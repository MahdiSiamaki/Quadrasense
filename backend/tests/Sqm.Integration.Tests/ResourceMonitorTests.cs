using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Sqm.Api.Operations;
using Sqm.Infrastructure.DataImport;

namespace Sqm.Integration.Tests;

public sealed class ResourceMonitorTests
{
    private sealed class BrokenCounter : TimeProvider
    {
        public TaskCompletionSource Attempted { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public override long GetTimestamp()
        {
            Attempted.TrySetResult();
            throw new UnauthorizedAccessException("Counter unavailable");
        }
    }

    [Fact]
    public async Task ABlockedCounterCannotStopTheApi()
    {
        var host = Host.CreateApplicationBuilder();
        var clock = new BrokenCounter();
        using var monitor = new ResourceMonitor(clock, Options.Create(new ImportStorageOptions()),
            host.Configuration, host.Environment, NullLogger<ResourceMonitor>.Instance, new MonitoringBuffer());
        var ct = TestContext.Current.CancellationToken;
        await monitor.StartAsync(ct);
        await clock.Attempted.Task.WaitAsync(TimeSpan.FromSeconds(5), ct);
        await monitor.StopAsync(ct);
        Assert.False(monitor.ExecuteTask!.IsFaulted);
        Assert.Empty(monitor.Read().History);
    }

    [Fact]
    public void AContainerUsesItsOwnLimitAndUsageIncludingWhenItIsFull()
    {
        string[] host = ["MemTotal:  8192 kB", "MemAvailable:  5120 kB"];
        Assert.Equal(("cgroup", new Capacity(2000, 900)), SystemCapacity.LinuxMemory(host, 2000, 1100, []));
        Assert.Equal(("cgroup", new Capacity(2000, 0)), SystemCapacity.LinuxMemory(host, 2000, 2001, []));
        Assert.Null(SystemCapacity.LinuxMemory(host, 2000, null, []).Memory);
        Assert.Equal(("os", new Capacity(8388608, 5242880)), SystemCapacity.LinuxMemory(host, long.MaxValue, 123, []));
        Assert.Null(SystemCapacity.LinuxMemory(["MemTotal: 7 kB"], null, null, []).Memory);
    }

    [Fact]
    public void FilesAContainerHasWrittenAreNotMemoryInUse()
    {
        // Measured 2026-12-12: a 512 MB container read 99% full after writing a 900 MB file, 3% without its cache.
        string[] v2 = ["anon 400", "file 1500", "inactive_file 1500", "active_file 0"];
        string[] v1 = ["inactive_file 7", "total_inactive_file 1500"];
        Assert.Equal(("cgroup", new Capacity(2000, 1600)), SystemCapacity.LinuxMemory([], 2000, 1900, v2));
        Assert.Equal(("cgroup", new Capacity(2000, 1600)), SystemCapacity.LinuxMemory([], 2000, 1900, v1));
        Assert.Equal(("cgroup", new Capacity(2000, 2000)), SystemCapacity.LinuxMemory([], 2000, 1400, v2));
    }

    [Fact]
    public void MissingOriginalsNeverReportFreeSpaceOnAnUnrelatedDisk()
    {
        var path = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString());
        var volumes = SystemCapacity.Volumes(path);
        Assert.Null(Assert.Single(volumes, v => v.Role == "originals").Space);
        Assert.True(Assert.Single(volumes, v => v.Role == "api").Space?.TotalBytes > 0);
    }
}
