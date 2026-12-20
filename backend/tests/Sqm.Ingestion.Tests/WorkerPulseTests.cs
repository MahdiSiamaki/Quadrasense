using Sqm.Ingestion;

namespace Sqm.Ingestion.Tests;

public sealed class WorkerPulseTests
{
    private sealed class Clock : TimeProvider
    {
        public long Now { get; set; }
        public override long GetTimestamp() => Now;
        public override long TimestampFrequency => 1;
    }

    [Fact]
    public void LongWorkNeedsALiveLeaseLoopAndAnIdleWorkerMustPoll()
    {
        var clock = new Clock();
        var pulse = new WorkerPulse(clock);
        var limit = TimeSpan.FromSeconds(120);
        pulse.BeginJob();
        clock.Now = 240;
        Assert.False(pulse.Live(limit));
        pulse.Beat();
        pulse.HeartbeatFailure();
        Assert.True(pulse.Live(limit));
        Assert.Contains("sqm_worker_heartbeat_failures_total 1", pulse.Metrics(limit), StringComparison.Ordinal);
        pulse.EndJob();
        clock.Now = 400;
        pulse.Beat();
        Assert.False(pulse.Live(limit));
        pulse.Poll();
        Assert.True(pulse.Live(limit));
    }
}
