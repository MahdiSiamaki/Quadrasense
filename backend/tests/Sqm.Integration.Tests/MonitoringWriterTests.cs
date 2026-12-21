using System.Collections.Concurrent;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.Routing.Patterns;
using Microsoft.Extensions.Logging.Abstractions;
using Sqm.Api.Operations;
using Sqm.Application.Operations;

namespace Sqm.Integration.Tests;

internal sealed class TemporaryJournal : IDisposable
{
    public string Path { get; } = Directory.CreateTempSubdirectory("journal-").FullName;
    public void Dispose() => Directory.Delete(Path, true);
}

public sealed class MonitoringWriterTests
{
    [Fact]
    public async Task FullOrUnavailableStorageRefusesOrdinaryWorkBeforeDispatch()
    {
        using var dir = new TemporaryJournal();
        using var full = new MonitoringBuffer(dir.Path, 4096);
        Assert.True(full.Add(new OperationalEvent(Guid.NewGuid(), DateTimeOffset.UtcNow, "service", "info", "fixture")));
        using var unavailable = new MonitoringBuffer(Path.Combine(dir.Path, ".writer"));
        using var otherReplica = new MonitoringBuffer(dir.Path);
        foreach (var buffer in new[] { full, unavailable, otherReplica })
        {
            using var log = new OperationalLog(TimeProvider.System, buffer);
            var context = new DefaultHttpContext();
            context.SetEndpoint(new RouteEndpoint(_ => Task.CompletedTask,
                RoutePatternFactory.Parse("/api/v1/example"), 0, null, null));
            await log.ObserveAsync(context, _ => throw new InvalidOperationException("unexpected dispatch"));
            Assert.Equal(503, context.Response.StatusCode);
            Assert.Contains("sqm_recording_blocked 1", buffer.Metrics(), StringComparison.Ordinal);
        }
        Assert.Equal(1, full.Status().Pending);
    }

    [Fact]
    public async Task ACorruptLineIsRetainedAndDoesNotHideTheNextObservation()
    {
        var ct = TestContext.Current.CancellationToken;
        using var dir = new TemporaryJournal();
        var id = Guid.NewGuid();
        using (var first = new MonitoringBuffer(dir.Path))
            Assert.True(first.Add(new OperationalEvent(id, DateTimeOffset.UtcNow, "service", "warning", "test")));
        var file = Assert.Single(Directory.GetFiles(dir.Path, "*.wal"));
        await File.WriteAllTextAsync(file, "broken\n" + await File.ReadAllTextAsync(file, ct), ct);
        using var buffer = new MonitoringBuffer(dir.Path);
        var store = new InterruptedWrite();
        store.Interrupt.SetResult();
        using var writer = new MonitoringWriter(buffer, store, TimeProvider.System, NullLogger<MonitoringWriter>.Instance);
        await writer.StartAsync(ct);
        await store.Started.Task.WaitAsync(TimeSpan.FromSeconds(5), ct);
        await writer.StopAsync(ct);
        Assert.Equal(new[] { id, id }, store.Attempts);
        Assert.Single(Directory.GetFiles(dir.Path, "*.bad"));
        Assert.Contains("sqm_recording_quarantined 1", buffer.Metrics(), StringComparison.Ordinal);
    }

    private sealed class InterruptedWrite : IMonitoringWriter
    {
        public List<Guid> Attempts { get; } = [];
        public TaskCompletionSource Started { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public TaskCompletionSource Interrupt { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public async Task AppendAsync(Guid instance, IReadOnlyList<OperationalEvent> events, IReadOnlyList<ResourceReading> samples,
            CancellationToken ct)
        {
            Attempts.Add(Assert.Single(events).Id);
            if (Attempts.Count == 1)
            {
                Started.SetResult();
                await Interrupt.Task.WaitAsync(ct);
                throw new IOException("lost commit response");
            }
        }
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task GracefulStopRetriesPendingWritesWithTheSameKey(bool stopDuringWrite)
    {
        var ct = TestContext.Current.CancellationToken;
        using var buffer = new MonitoringBuffer();
        var store = new InterruptedWrite();
        using var writer = new MonitoringWriter(buffer, store, TimeProvider.System, NullLogger<MonitoringWriter>.Instance);
        var id = Guid.NewGuid();
        buffer.Add(new OperationalEvent(id, DateTimeOffset.UtcNow, "service", "warning", "test"));
        await writer.StartAsync(ct);
        await store.Started.Task.WaitAsync(TimeSpan.FromSeconds(5), ct);
        if (!stopDuringWrite)
        {
            store.Interrupt.SetResult();
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeout.CancelAfter(TimeSpan.FromSeconds(5));
            while (!buffer.Status().Retrying) await Task.Delay(10, timeout.Token);
        }
        var stopping = writer.StopAsync(ct);
        if (stopDuringWrite) store.Interrupt.SetResult();
        await stopping;
        Assert.Equal(new[] { id, id }, store.Attempts);
        Assert.Equal(0, buffer.Status().Pending);
        Assert.NotNull(buffer.Status().LastCommit);
    }

    [Fact]
    public void AProbeAnswersOnlyForRequestsThatArrivedBeforeItBegan()
    {
        using var dir = new TemporaryJournal();
        using var buffer = new MonitoringBuffer(dir.Path);
        Assert.True(buffer.TryReserve());
        // The directory stops taking writes: the next request is refused, not admitted on the last answer.
        var probe = Path.Combine(dir.Path, ".probe");
        File.Delete(probe);
        Directory.CreateDirectory(probe);
        Assert.False(buffer.TryReserve());
        Directory.Delete(probe);
        Assert.True(buffer.TryReserve());
    }

    [Fact]
    public async Task ObservationsThatArriveTogetherShareFlushesAndAreEachKeptOnce()
    {
        var ct = TestContext.Current.CancellationToken;
        using var dir = new TemporaryJournal();
        var ids = Enumerable.Range(0, 600).Select(_ => Guid.NewGuid()).ToArray();
        using (var buffer = new MonitoringBuffer(dir.Path))
        {
            // More than two segments of 256, written by many threads at once.
            var kept = await Task.WhenAll(ids.Select(id => Task.Run(() => buffer.TryReserve() &&
                buffer.Add(new OperationalEvent(id, DateTimeOffset.UtcNow, "http", "info", "fixture"), reserved: true), ct)));
            Assert.All(kept, Assert.True);
        }
        using var restart = new MonitoringBuffer(dir.Path);
        Assert.Equal(ids.Length, restart.Status().Pending);
        var store = new Collected();
        using var writer = new MonitoringWriter(restart, store, TimeProvider.System, NullLogger<MonitoringWriter>.Instance);
        await writer.StartAsync(ct);
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(30));
        while (restart.Status().Pending != 0) await Task.Delay(20, timeout.Token);
        await writer.StopAsync(ct);
        Assert.Equal(ids.Order(), store.Ids.Order());
        Assert.Empty(Directory.GetFiles(dir.Path, "*.bad"));
    }

    [Fact]
    public async Task ObservationsKeptWhileTheWriterTakesTheirFilesAreEachStoredOnce()
    {
        var ct = TestContext.Current.CancellationToken;
        using var dir = new TemporaryJournal();
        var ids = Enumerable.Range(0, 600).Select(_ => Guid.NewGuid()).ToArray();
        var store = new Collected();
        using (var buffer = new MonitoringBuffer(dir.Path))
        {
            using var writer = new MonitoringWriter(buffer, store, TimeProvider.System, NullLogger<MonitoringWriter>.Instance);
            await writer.StartAsync(ct);
            // In waves: the writer takes, flushes and deletes files while other requests write and flush.
            // A file it took that is still open cannot be deleted on Windows, and stays pending.
            foreach (var wave in ids.Chunk(60))
            {
                var kept = await Task.WhenAll(wave.Select(id => Task.Run(() => buffer.TryReserve() &&
                    buffer.Add(new OperationalEvent(id, DateTimeOffset.UtcNow, "http", "info", "fixture"), reserved: true), ct)));
                Assert.All(kept, Assert.True);
            }
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeout.CancelAfter(TimeSpan.FromSeconds(30));
            while (buffer.Status().Pending != 0) await Task.Delay(20, timeout.Token);
            await writer.StopAsync(ct);
        }
        Assert.Equal(ids.Order(), store.Ids.Order());
        Assert.Empty(Directory.GetFiles(dir.Path, "*.wal"));
        Assert.Empty(Directory.GetFiles(dir.Path, "*.bad"));
    }

    [Fact]
    public void AFullFileIsClosedAtOnceSoAnOutageHoldsNoFilesOpen()
    {
        using var dir = new TemporaryJournal();
        using var buffer = new MonitoringBuffer(dir.Path);
        // Nothing drains the journal, as while PostgreSQL is down: one full file of 256 lines, and the next.
        for (var i = 0; i < 300; i++)
        {
            Assert.True(buffer.TryReserve());
            Assert.True(buffer.Add(new OperationalEvent(Guid.NewGuid(), DateTimeOffset.UtcNow, "http", "info", "fixture"),
                reserved: true));
        }
        var files = Directory.GetFiles(dir.Path, "*.wal").Order(StringComparer.Ordinal).ToArray();
        Assert.Equal(2, files.Length);
        if (!HeldOpen(files[1])) Assert.Skip("This platform does not refuse exclusive access to a file held open.");
        Assert.False(HeldOpen(files[0]));
    }

    private static bool HeldOpen(string path)
    {
        try
        {
            using var exclusive = File.Open(path, FileMode.Open, FileAccess.Read, FileShare.None);
            return false;
        }
        catch (IOException)
        {
            return true;
        }
    }

    private sealed class Collected : IMonitoringWriter
    {
        public ConcurrentQueue<Guid> Ids { get; } = [];
        public Task AppendAsync(Guid instance, IReadOnlyList<OperationalEvent> events, IReadOnlyList<ResourceReading> samples,
            CancellationToken ct)
        {
            foreach (var entry in events) Ids.Enqueue(entry.Id);
            return Task.CompletedTask;
        }
    }
}
