using System.Threading.Channels;
using Sqm.Application.Operations;

namespace Sqm.Api.Operations;

public sealed record RecordingStatus(Guid Instance, long Pending, long Dropped, bool Retrying, DateTimeOffset? LastCommit);

/// <summary>Separate the synchronous logging provider from database I/O and ILogger construction.</summary>
public sealed class MonitoringBuffer
{
    internal sealed record Observation(OperationalEvent? Event, ResourceReading? Sample);
    private readonly Channel<Observation> _channel = Channel.CreateBounded<Observation>(
        new BoundedChannelOptions(16384) { SingleReader = true, FullMode = BoundedChannelFullMode.Wait });
    private long _pending;
    private long _dropped;
    private long _lastCommit;
    internal Guid Instance { get; } = Guid.NewGuid();
    internal ChannelReader<Observation> Reader => _channel.Reader;
    internal volatile bool Retrying;

    public void Add(OperationalEvent entry) => Enqueue(new(entry, null));
    public void Add(ResourceReading sample) => Enqueue(new(null, sample));

    private void Enqueue(Observation item)
    {
        Interlocked.Increment(ref _pending);
        if (_channel.Writer.TryWrite(item)) return;
        Interlocked.Decrement(ref _pending);
        Interlocked.Increment(ref _dropped);
    }

    internal void Committed(int count, DateTimeOffset at)
    {
        Interlocked.Add(ref _pending, -count);
        Interlocked.Exchange(ref _lastCommit, at.UtcTicks);
        Retrying = false;
    }

    internal void Complete() => _channel.Writer.TryComplete();

    public RecordingStatus Status()
    {
        var ticks = Interlocked.Read(ref _lastCommit);
        return new(Instance, Interlocked.Read(ref _pending), Interlocked.Read(ref _dropped), Retrying,
            ticks == 0 ? null : new DateTimeOffset(ticks, TimeSpan.Zero));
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
        var events = new List<OperationalEvent>();
        var samples = new List<ResourceReading>();
        while (await buffer.Reader.WaitToReadAsync(ct).ConfigureAwait(false))
        {
            if (!stoppingToken.IsCancellationRequested)
                await Task.Delay(TimeSpan.FromMilliseconds(100), ct).ConfigureAwait(false);
            while (events.Count + samples.Count < 256 && buffer.Reader.TryRead(out var item))
            {
                if (item.Event != null) events.Add(item.Event);
                if (item.Sample != null) samples.Add(item.Sample);
            }
            var delay = 1;
            var finalAttempt = false;
            while (true)
            {
                try
                {
                    await store.AppendAsync(buffer.Instance, events, samples, ct).ConfigureAwait(false);
                    buffer.Committed(events.Count + samples.Count, clock.GetUtcNow());
                    events.Clear();
                    samples.Clear();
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
