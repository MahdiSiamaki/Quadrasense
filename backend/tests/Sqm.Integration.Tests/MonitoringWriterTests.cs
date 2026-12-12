using Microsoft.Extensions.Logging.Abstractions;
using Sqm.Api.Operations;
using Sqm.Application.Operations;

namespace Sqm.Integration.Tests;

public sealed class MonitoringWriterTests
{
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
        var buffer = new MonitoringBuffer();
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
}
