namespace Sqm.Application.Operations;

// Small, allow-listed facts only. No raw log messages, URLs, paths or connection details.
public sealed record OperationalEvent(Guid Id, DateTimeOffset At, string Kind, string Level, string Source,
    string? Method = null, int? Status = null, long? ElapsedMs = null, string? RequestId = null,
    string? CorrelationId = null, int? EventCode = null, string? ExceptionType = null);

public sealed record DiskReading(string Role, string? Drive, long Total, long Available);

public sealed record ResourceReading(Guid Id, DateTimeOffset At, double? Cpu, long WorkingSet, long ManagedBytes,
    int Threads, string MemoryScope, long? TotalBytes, long? AvailableBytes, IReadOnlyList<DiskReading> Disks);

public interface IMonitoringWriter
{
    Task AppendAsync(Guid instance, IReadOnlyList<OperationalEvent> events, IReadOnlyList<ResourceReading> samples,
        CancellationToken ct);
}
