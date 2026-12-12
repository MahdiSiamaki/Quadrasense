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
            host.Configuration, host.Environment, NullLogger<ResourceMonitor>.Instance);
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
        Assert.Equal(("cgroup", new Capacity(2000, 900)), SystemCapacity.LinuxMemory(host, 2000, 1100));
        Assert.Equal(("cgroup", new Capacity(2000, 0)), SystemCapacity.LinuxMemory(host, 2000, 2001));
        Assert.Null(SystemCapacity.LinuxMemory(host, 2000, null).Memory);
        Assert.Equal(("os", new Capacity(8388608, 5242880)), SystemCapacity.LinuxMemory(host, long.MaxValue, 123));
        Assert.Null(SystemCapacity.LinuxMemory(["MemTotal: 7 kB"], null, null).Memory);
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
