using System.Diagnostics;
using System.Globalization;
using System.Reflection;
using System.Runtime;
using System.Runtime.InteropServices;
using Microsoft.Extensions.Options;
using Sqm.Application.Operations;
using Sqm.Infrastructure.DataImport;

namespace Sqm.Api.Operations;

public sealed record Capacity(long TotalBytes, long AvailableBytes);
public sealed record Volume(string Role, string? Drive, string? Format, Capacity? Space);
public sealed record Sample(DateTimeOffset At, double? CpuPercent, long WorkingSet, long ManagedBytes,
    int Threads, string MemoryScope, Capacity? Memory);
public sealed record RuntimeInfo(string Os, string OsArchitecture, string Architecture, int Processors,
    string Runtime, string? AspNet, string? Sdk, string? Target, string? CSharp, string? TargetCSharp,
    string? Build, bool ServerGc, long GcBudget, DateTimeOffset StartedAt, bool WorkerInProcess);

/// <summary>Keep a local live tail and archive every sample independently of the browser.</summary>
public sealed partial class ResourceMonitor : BackgroundService
{
    [LoggerMessage(EventId = 4940, Level = LogLevel.Warning, Message = "API resource counters unavailable")]
    private partial void LogCountersUnavailable(Exception exception);

    private readonly ILogger<ResourceMonitor> _logger;
    private readonly MonitoringBuffer _buffer;
    private volatile bool _unavailable;
    private readonly Queue<Sample> _history = new();
    private readonly Lock _gate = new();
    private readonly TimeProvider _clock;
    private readonly RuntimeInfo _runtime;
    private readonly string _originals;
    private TimeSpan _cpu;
    private long? _stamp;

    public ResourceMonitor(TimeProvider clock, IOptions<ImportStorageOptions> storage, IConfiguration config,
        IHostEnvironment environment, ILogger<ResourceMonitor> logger, MonitoringBuffer buffer)
    {
        ArgumentNullException.ThrowIfNull(storage);
        _logger = logger;
        _buffer = buffer;
        _clock = clock;
        _originals = storage.Value.RootPath;
        using var process = Process.GetCurrentProcess();
        var assembly = typeof(ResourceMonitor).Assembly;
        var build = assembly.GetCustomAttributes<AssemblyMetadataAttribute>().ToDictionary(a => a.Key, a => a.Value);
        _runtime = new(RuntimeInformation.OSDescription, RuntimeInformation.OSArchitecture.ToString(),
            RuntimeInformation.ProcessArchitecture.ToString(), Environment.ProcessorCount,
            RuntimeInformation.FrameworkDescription, VersionOf(typeof(WebApplication).Assembly)?.Split('+')[0],
            build.GetValueOrDefault("Sdk"), build.GetValueOrDefault("Target"), build.GetValueOrDefault("CSharp"),
            build.GetValueOrDefault("TargetCSharp"), VersionOf(assembly), GCSettings.IsServerGC,
            GC.GetGCMemoryInfo().TotalAvailableMemoryBytes, process.StartTime.ToUniversalTime(),
            config.GetValue("Import:RunWorkerInProcess", environment.IsDevelopment()));
    }

    private static string? VersionOf(Assembly assembly) =>
        assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(15), _clock);
        do
        {
            try
            {
                Capture();
                _unavailable = false;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                // A restricted /proc or a transient OS failure must not stop the host.
                // Report once per outage and resume with a fresh CPU interval.
                _stamp = null;
                if (!_unavailable)
                {
                    _unavailable = true;
                    LogCountersUnavailable(ex);
                }
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken).ConfigureAwait(false));
    }

    private void Capture()
    {
        using var process = Process.GetCurrentProcess();
        var stamp = _clock.GetTimestamp();
        var cpu = process.TotalProcessorTime;
        var elapsed = _stamp is long previous ? _clock.GetElapsedTime(previous, stamp).TotalSeconds : 0;
        double? percent = elapsed <= 0 ? null
            : Math.Clamp(100 * (cpu - _cpu).TotalSeconds / elapsed / _runtime.Processors, 0, 100);
        (_stamp, _cpu) = (stamp, cpu);
        var (scope, memory) = SystemCapacity.Memory();
        var point = new Sample(MonitoringBuffer.Timestamp(_clock), percent, process.WorkingSet64, GC.GetTotalMemory(false),
            process.Threads.Count, scope, memory);
        var disks = SystemCapacity.Volumes(_originals).Where(v => v.Space != null)
            .Select(v => new DiskReading(v.Role, v.Drive, v.Space!.TotalBytes, v.Space.AvailableBytes)).ToArray();
        _buffer.Add(new ResourceReading(Guid.NewGuid(), point.At, percent, point.WorkingSet, point.ManagedBytes,
            point.Threads, scope, memory?.TotalBytes, memory?.AvailableBytes, disks));
        lock (_gate)
        {
            _history.Enqueue(point);
            while (_history.Count > 240 || point.At - _history.Peek().At > TimeSpan.FromHours(1))
                _history.Dequeue();
        }
    }

    public (RuntimeInfo Runtime, Sample[] History, Volume[] Volumes) Read()
    {
        Sample[] history;
        lock (_gate)
            history = _unavailable ? [] : [.. _history];
        return (_runtime, history, SystemCapacity.Volumes(_originals));
    }
}

public static class SystemCapacity
{
    // A GC budget is neither installed RAM nor free RAM. Prefer the process's Linux
    // memory controller when constrained, otherwise show what the OS reports.
    public static (string Scope, Capacity? Memory) Memory()
    {
        if (OperatingSystem.IsWindows())
        {
            var status = new MemoryStatus { Length = (uint)Marshal.SizeOf<MemoryStatus>() };
            return ("os", GlobalMemoryStatusEx(ref status) ? new(status.Total, status.Available) : null);
        }
        if (!OperatingSystem.IsLinux()) return ("os", null);
        var limit = ReadNumber("/sys/fs/cgroup/memory.max") ?? ReadNumber("/sys/fs/cgroup/memory/memory.limit_in_bytes");
        var used = ReadNumber("/sys/fs/cgroup/memory.current") ?? ReadNumber("/sys/fs/cgroup/memory/memory.usage_in_bytes");
        var stat = TryRead(() => File.ReadAllLines("/sys/fs/cgroup/memory.stat"))
            ?? TryRead(() => File.ReadAllLines("/sys/fs/cgroup/memory/memory.stat")) ?? [];
        var info = TryRead(() => File.ReadAllLines("/proc/meminfo")) ?? [];
        return LinuxMemory(info, limit, used, stat);
    }

    public static (string Scope, Capacity? Memory) LinuxMemory(string[] info, long? limit, long? used, string[] stat)
    {
        static long? Field(string[] lines, string name) =>
            long.TryParse(lines.FirstOrDefault(line => line.StartsWith(name + " ", StringComparison.Ordinal))?
                .Split(' ', StringSplitOptions.RemoveEmptyEntries).ElementAtOrDefault(1),
                CultureInfo.InvariantCulture, out var value) ? value : null;
        long? Bytes(string name) => Field(info, name) * 1024;
        var total = Bytes("MemTotal:");
        if (limit is > 0 and < (1L << 60) && (total is null || limit <= total))
        {
            // A written file stays in the container's cache until something needs the room, so every
            // upload fills it. The kernel gives that part back first; docker stats leaves it out too.
            var cache = Field(stat, "total_inactive_file") ?? Field(stat, "inactive_file") ?? 0;
            return ("cgroup", used is >= 0
                ? new(limit.Value, Math.Clamp(limit.Value - used.Value + cache, 0, limit.Value)) : null);
        }
        var free = Bytes("MemAvailable:");
        return ("os", total is > 0 && free is >= 0 && free <= total ? new(total.Value, free.Value) : null);
    }

    private static long? ReadNumber(string path) =>
        long.TryParse(TryRead(() => File.ReadAllText(path)), CultureInfo.InvariantCulture, out var n) ? n : null;

    private static T? TryRead<T>(Func<T> read) where T : class
    {
        try { return read(); }
        catch (IOException) { return null; }
        catch (UnauthorizedAccessException) { return null; }
    }

    public static Volume[] Volumes(string originals)
    {
        var drives = TryRead(DriveInfo.GetDrives) ?? [];
        var comparison = OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal;
        // A Linux mount may sit below another one. Match directory boundaries, longest first.
        DriveInfo? Find(string path) => drives.Where(d => path.StartsWith(d.Name, comparison) &&
            (Path.EndsInDirectorySeparator(d.Name) || path.Length == d.Name.Length ||
             path[d.Name.Length] == Path.DirectorySeparatorChar)).MaxBy(d => d.Name.Length);
        var api = Find(AppContext.BaseDirectory);
        var files = Directory.Exists(originals) ? Find(Path.GetFullPath(originals)) : null;
        var volumes = new List<Volume>();
        foreach (var drive in drives)
        {
            if (drive != api && drive != files && !(OperatingSystem.IsWindows() && drive.DriveType == DriveType.Fixed))
                continue;
            var role = drive == api ? drive == files ? "shared" : "api" : drive == files ? "originals" : "disk";
            var letter = OperatingSystem.IsWindows() ? drive.Name[..2] : null;
            var space = TryRead(() => new Capacity(drive.TotalSize, drive.AvailableFreeSpace));
            volumes.Add(new(role, letter, TryRead(() => drive.DriveFormat), space?.TotalBytes > 0 ? space : null));
        }
        if (api is null) volumes.Add(new("api", null, null, null));
        if (files is null && !string.IsNullOrWhiteSpace(originals)) volumes.Add(new("originals", null, null, null));
        return [.. volumes];
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MemoryStatus
    {
        public uint Length, Load;
        public long Total, Available, Page, AvailablePage, Virtual, AvailableVirtual, Extended;
    }

    [DllImport("kernel32.dll", ExactSpelling = true)]
    [DefaultDllImportSearchPaths(DllImportSearchPath.System32)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool GlobalMemoryStatusEx(ref MemoryStatus status);
}
