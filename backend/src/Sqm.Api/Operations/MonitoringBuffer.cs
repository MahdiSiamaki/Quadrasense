using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading.Channels;
using Microsoft.Win32.SafeHandles;
using Sqm.Application.Operations;

namespace Sqm.Api.Operations;

public sealed record RecordingStatus(Guid Instance, long Pending, long Dropped, bool Retrying, DateTimeOffset? LastCommit);

/// <summary>One single-writer journal per replica. Only the segment index lives in memory.</summary>
public sealed class MonitoringBuffer : IDisposable
{
    internal sealed record Observation(Guid Run, OperationalEvent? Event, ResourceReading? Sample);
    internal sealed class Batch(string path, DateTimeOffset at)
    {
        public string Path { get; } = path;
        public DateTimeOffset At { get; } = at;
        public long Bytes { get; set; }
        public int Count { get; set; }
        public bool Damaged { get; set; }
        public List<Observation> Memory { get; } = [];
        // The segment being written: its open file, and how many of its lines are known to be on disk.
        public SafeFileHandle? Handle { get; set; }
        public bool Failed { get; set; }
        public long Durable;
    }

    private readonly Lock _gate = new();
    private readonly Lock _flushGate = new();
    private readonly Lock _probeGate = new();
    private long _probesBegun, _probed;
    private bool _probeOk;
    private readonly Queue<Batch> _queue = [];
    private readonly Channel<bool> _signal = Channel.CreateBounded<bool>(1);
    private readonly string? _root;
    private readonly long _limit;
    private readonly bool _disabled;
    private FileStream? _lease;
    private Batch? _tail;
    private bool _closed;
    private bool _blocked;
    private long _pending, _dropped, _bytes, _damaged, _reserved;
    private DateTimeOffset? _lastCommit;
    internal Guid Instance { get; } = Guid.NewGuid();
    internal volatile bool Retrying;
    private const int Slot = 4096;

    // PostgreSQL timestamptz stores whole microseconds. Choose that precision at
    // capture so a JSON replay cannot round a late tick into the next millisecond.
    internal static DateTimeOffset Timestamp(TimeProvider clock)
    {
        var instant = clock.GetUtcNow();
        return instant.AddTicks(-(instant.Ticks % TimeSpan.TicksPerMicrosecond));
    }

    // A null directory is for hosts with recording disabled and in-process test doubles.
    public MonitoringBuffer(string? directory = null, long maxBytes = 1L << 30, bool disabled = false)
    {
        _disabled = disabled;
        _root = disabled || directory == null ? null : Path.GetFullPath(directory);
        ArgumentOutOfRangeException.ThrowIfLessThan(maxBytes, Slot);
        _limit = maxBytes;
        if (_root != null) Open();
    }

    private void Open()
    {
        if (_root == null || _lease != null) return;
        try
        {
            if (OperatingSystem.IsWindows()) Directory.CreateDirectory(_root);
            else Directory.CreateDirectory(_root, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
            _lease = new FileStream(Path.Combine(_root, ".writer"), FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None);
            _damaged = Directory.EnumerateFiles(_root, "*.bad").LongCount();
            foreach (var path in Directory.EnumerateFiles(_root, "*.wal").Order(StringComparer.Ordinal))
            {
                var batch = new Batch(path, File.GetCreationTimeUtc(path)) { Bytes = new FileInfo(path).Length };
                batch.Count = Read(batch).Count;
                _bytes += batch.Bytes;
                _pending += batch.Count;
                _queue.Enqueue(batch);
            }
            if (_queue.Count > 0) _signal.Writer.TryWrite(true);
            _blocked = false;
        }
        catch (Exception ex) when (IsStorageError(ex))
        {
            _lease?.Dispose();
            _lease = null;
            _queue.Clear();
            _pending = _bytes = 0;
            _blocked = true;
        }
    }

    private static bool IsStorageError(Exception ex) => ex is IOException or UnauthorizedAccessException;

    // One protected line per observation. A torn tail cannot consume a later observation.
    internal static List<Observation> Read(Batch batch)
    {
        if (batch.Path.Length == 0) return batch.Memory;
        var rows = new List<Observation>();
        foreach (var line in File.ReadLines(batch.Path))
        {
            try
            {
                if (line.Length > 65 && line[64] == ' ' &&
                    Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(line[65..]))) == line[..64] &&
                    JsonSerializer.Deserialize<Observation>(line.AsSpan(65)) is { } row &&
                    (row.Event == null) != (row.Sample == null))
                {
                    rows.Add(row);
                    continue;
                }
            }
            catch (JsonException) { }
            batch.Damaged = true;
        }
        if (rows.Count == 0) batch.Damaged = true;
        return rows;
    }

    private long Free() => _root == null ? long.MaxValue : new DriveInfo(_root).AvailableFreeSpace;

    public bool TryReserve()
    {
        lock (_gate)
        {
            if (_root == null) return true;
            Open();
            if (_closed || _lease == null) return false;
            try
            {
                if (_bytes + _reserved + Slot > _limit || Free() < _reserved + Slot)
                {
                    _blocked = true;
                    return false;
                }
            }
            catch (Exception ex) when (IsStorageError(ex))
            {
                _blocked = true;
                return false;
            }
            _reserved += Slot;
        }
        if (Probe()) return true;
        lock (_gate)
        {
            _reserved -= Slot;
            _blocked = true;
        }
        return false;
    }

    // Verify access to this directory before dispatch, including after a remount. A probe answers for
    // every request that arrived before it began, so requests that arrive together share one instead of
    // queueing for a write and a flush each: 40 at once waited 0.97 s for theirs on Linux (2026-12-20).
    private bool Probe()
    {
        var arrived = Interlocked.Read(ref _probesBegun);
        lock (_probeGate)
        {
            if (_probed > arrived) return _probeOk;
            var number = Interlocked.Increment(ref _probesBegun);
            try
            {
                using var probe = File.Open(Path.Combine(_root!, ".probe"), FileMode.Create, FileAccess.Write);
                probe.WriteByte(1);
                probe.Flush(true);
                _probeOk = true;
            }
            catch (Exception ex) when (IsStorageError(ex))
            {
                _probeOk = false;
            }
            _probed = number;
            if (_probeOk) lock (_gate) _blocked = false;
            return _probeOk;
        }
    }

    public bool Add(OperationalEvent entry, bool reserved = false) => Enqueue(new(Instance, entry, null), reserved);
    public bool Add(ResourceReading sample) => Enqueue(new(Instance, null, sample), false);

    private bool Enqueue(Observation item, bool reserved)
    {
        Batch segment;
        int line;
        lock (_gate)
        {
            if (_disabled) return true;
            if (reserved && _root != null) _reserved -= Slot;
            if (_closed) return false;
            try
            {
                Open();
                if (_root == null)
                {
                    if (_pending >= 16384) return false;
                    if (_tail == null) StartSegment(string.Empty);
                    _tail!.Memory.Add(item);
                    _pending++;
                    if (++_tail.Count == 256) _tail = null;
                    _signal.Writer.TryWrite(true);
                    return true;
                }
                var json = JsonSerializer.SerializeToUtf8Bytes(item);
                var prefix = Encoding.ASCII.GetBytes(Convert.ToHexString(SHA256.HashData(json)) + " ");
                var size = prefix.Length + json.Length + 1;
                // Keep the last tenth of capacity available to events.
                var ceiling = item.Sample == null ? _limit : _limit - _limit / 10;
                if (_lease == null || _bytes + _reserved + size > ceiling || Free() < _reserved + size)
                {
                    _dropped++;
                    if (item.Sample == null) _blocked = true;
                    return false;
                }
                if (_tail == null)
                {
                    var path = Path.Combine(_root, $"{DateTime.UtcNow.Ticks:D19}-{Guid.NewGuid():N}.wal");
                    var handle = File.OpenHandle(path, FileMode.CreateNew, FileAccess.Write, FileShare.Read);
                    StartSegment(path);
                    _tail!.Handle = handle;
                }
                segment = _tail!;
                var bytes = new byte[size];
                prefix.CopyTo(bytes, 0);
                json.CopyTo(bytes, prefix.Length);
                bytes[^1] = 10;
                RandomAccess.Write(segment.Handle!, bytes, segment.Bytes);
                segment.Bytes += size;
                _bytes += size;
                _pending++;
                line = ++segment.Count;
                // A full segment takes no more lines. Its last request closes it once that line is on disk.
                if (line == 256) _tail = null;
                _signal.Writer.TryWrite(true);
            }
            catch (Exception ex) when (IsStorageError(ex))
            {
                _dropped++;
                _blocked = true;
                if (_tail != null)
                {
                    Close(_tail);
                    _signal.Writer.TryWrite(true);
                }
                _tail = null;
                return false;
            }
        }
        if (!Flushed(segment, line)) return false;
        if (line == 256) Release(segment);
        if (item.Event != null) lock (_gate) _blocked = false;
        return true;
    }

    // Wait until a line is on disk. One flush covers every line written before it began, as in a database's
    // group commit, so requests that arrive together share it instead of queueing for one each.
    private bool Flushed(Batch segment, int line)
    {
        if (Interlocked.Read(ref segment.Durable) >= line) return true;
        lock (_flushGate)
        {
            SafeFileHandle handle;
            long target;
            lock (_gate)
            {
                if (Interlocked.Read(ref segment.Durable) >= line) return true;
                if (segment.Failed || segment.Handle == null) return false;
                (handle, target) = (segment.Handle, segment.Count);
            }
            try
            {
                RandomAccess.FlushToDisk(handle);
            }
            catch (ObjectDisposedException)
            {
                // Closed meanwhile: sealing flushed it, a failure did not.
                return Interlocked.Read(ref segment.Durable) >= line;
            }
            catch (Exception ex) when (IsStorageError(ex))
            {
                lock (_gate)
                {
                    _dropped++;
                    _blocked = true;
                    if (segment.Handle == handle)
                    {
                        segment.Failed = true;
                        handle.Dispose();
                        segment.Handle = null;
                        if (_tail == segment) _tail = null;
                        _signal.Writer.TryWrite(true);
                    }
                }
                return false;
            }
            Advance(ref segment.Durable, target);
            return true;
        }
    }

    // Close a segment that takes no more lines, once they are on disk or the flush has failed.
    private void Release(Batch segment)
    {
        lock (_gate)
        {
            segment.Handle?.Dispose();
            segment.Handle = null;
        }
    }

    // Under the gate: flush the segment, so that every line written to it is on disk, and close it.
    private void Seal(Batch segment)
    {
        if (segment.Handle != null)
        {
            RandomAccess.FlushToDisk(segment.Handle);
            Advance(ref segment.Durable, segment.Count);
            segment.Handle.Dispose();
            segment.Handle = null;
        }
        if (_tail == segment) _tail = null;
    }

    // Under the gate, when a segment must close: keep what was written if the disk still takes a flush.
    private void Close(Batch segment)
    {
        try
        {
            Seal(segment);
        }
        catch (Exception ex) when (IsStorageError(ex))
        {
            _dropped++;
            _blocked = true;
            segment.Failed = true;
            segment.Handle?.Dispose();
            segment.Handle = null;
            if (_tail == segment) _tail = null;
        }
    }

    private static void Advance(ref long field, long value)
    {
        var seen = Interlocked.Read(ref field);
        while (seen < value)
        {
            var was = Interlocked.CompareExchange(ref field, value, seen);
            if (was == seen) return;
            seen = was;
        }
    }

    private void StartSegment(string path)
    {
        _tail = new Batch(path, DateTimeOffset.UtcNow);
        _queue.Enqueue(_tail);
    }

    internal async ValueTask<Batch?> NextAsync(CancellationToken ct)
    {
        while (true)
        {
            Batch? next = null;
            lock (_gate)
            {
                Open();
                if (_queue.TryPeek(out var batch))
                {
                    // New lines start another file. This one is flushed and closed outside the gate,
                    // so requests do not wait for that flush, and the writer reads a closed file.
                    if (batch == _tail) _tail = null;
                    next = batch;
                }
                else if (_closed) return null;
            }
            if (next != null)
            {
                if (next.Handle != null)
                {
                    Flushed(next, next.Count);
                    Release(next);
                }
                return next;
            }
            if (_root != null && _lease == null)
                await Task.Delay(TimeSpan.FromSeconds(2), ct).ConfigureAwait(false);
            else if (await _signal.Reader.WaitToReadAsync(ct).ConfigureAwait(false))
            {
                _signal.Reader.TryRead(out _);
                await Task.Delay(TimeSpan.FromMilliseconds(50), ct).ConfigureAwait(false);
            }
        }
    }

    internal void Committed(Batch batch, DateTimeOffset at)
    {
        lock (_gate)
        {
            if (batch.Path.Length > 0)
            {
                if (batch.Damaged)
                {
                    File.Move(batch.Path, Path.ChangeExtension(batch.Path, ".bad"));
                    _damaged++;
                }
                else File.Delete(batch.Path);
            }
            _queue.Dequeue();
            _pending -= batch.Count;
            _bytes -= batch.Bytes;
            if (batch.Count > 0) _lastCommit = at;
            Retrying = false;
        }
    }

    internal void Complete()
    {
        lock (_gate)
        {
            _closed = true;
            _signal.Writer.TryComplete();
        }
    }

    public RecordingStatus Status()
    {
        lock (_gate) return new(Instance, _pending, _dropped, Retrying, _lastCommit);
    }

    public string Metrics()
    {
        lock (_gate)
        {
            long free;
            try { free = Free(); }
            catch (Exception ex) when (IsStorageError(ex)) { free = 0; }
            var age = _queue.TryPeek(out var head) ? Math.Max(0, (long)(DateTimeOffset.UtcNow - head.At).TotalSeconds) : 0;
            return FormattableString.Invariant($"""
                sqm_recording_pending {_pending}
                sqm_recording_bytes {_bytes}
                sqm_recording_available_bytes {Math.Min(free, _limit - _bytes)}
                sqm_recording_oldest_seconds {age}
                sqm_recording_last_commit_seconds {_lastCommit?.ToUnixTimeSeconds() ?? 0}
                sqm_recording_blocked {(_blocked || (_root != null && free < Slot) ? 1 : 0)}
                sqm_recording_failures_total {_dropped}
                sqm_recording_quarantined {_damaged}

                """);
        }
    }

    public void Dispose()
    {
        Complete();
        lock (_gate)
        {
            foreach (var batch in _queue)
            {
                if (batch.Handle != null) Close(batch);
            }
        }
        _lease?.Dispose();
    }
}

/// <summary>Start before producers, stop after them. Drain accepted work on an orderly shutdown.</summary>
public sealed partial class MonitoringWriter(MonitoringBuffer buffer, IMonitoringWriter store,
    TimeProvider clock, ILogger<MonitoringWriter> logger) : BackgroundService
{
    [LoggerMessage(EventId = 4941, Level = LogLevel.Warning, Message = "Monitoring writes delayed. Retrying the pending batch.")]
    private static partial void WarnDelayed(ILogger logger);

    private readonly CancellationTokenSource _deadline = new();

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // StopAsync signals the channel to finish first. Its host deadline interrupts a
        // blocked database call only after giving the outstanding batch time to finish.
        var ct = _deadline.Token;
        while (await buffer.NextAsync(ct).ConfigureAwait(false) is { } batch)
        {
            var delay = 1;
            var finalAttempt = false;
            while (true)
            {
                try
                {
                    foreach (var group in MonitoringBuffer.Read(batch).GroupBy(x => x.Run))
                    {
                        var events = group.Select(x => x.Event).OfType<OperationalEvent>().ToArray();
                        var samples = group.Select(x => x.Sample).OfType<ResourceReading>().ToArray();
                        await store.AppendAsync(group.Key, events, samples, ct).ConfigureAwait(false);
                    }
                    buffer.Committed(batch, clock.GetUtcNow());
                    break;
                }
                catch (Exception) when (!ct.IsCancellationRequested)
                {
                    if (!buffer.Retrying) WarnDelayed(logger);
                    buffer.Retrying = true;
                    if (finalAttempt) return;
                    try
                    {
                        await Task.Delay(TimeSpan.FromSeconds(delay), stoppingToken).ConfigureAwait(false);
                    }
                    catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested && !ct.IsCancellationRequested)
                    {
                        // Stop can arrive either during the write or during backoff.
                        // In both cases give this batch one immediate, idempotent retry.
                        finalAttempt = true;
                    }
                    delay = Math.Min(30, delay * 2);
                }
            }
        }
    }

    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        buffer.Complete();
        using var registration = cancellationToken.Register(_deadline.Cancel);
        await base.StopAsync(cancellationToken).ConfigureAwait(false);
    }

    public override void Dispose()
    {
        _deadline.Dispose();
        base.Dispose();
    }
}
