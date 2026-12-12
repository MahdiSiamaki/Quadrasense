namespace Sqm.Application.Operations;

public sealed record HistoryRange(DateTimeOffset From, DateTimeOffset To, bool CurrentOnly = false)
{
    public bool Valid => From < To && From.Year >= 1900 && To.Year <= 9999;

    // Bucket averages keep the payload small. All summary statistics use the raw observations.
    public int BucketSeconds => (int)Math.Max(15, Math.Ceiling((To - From).TotalSeconds / 480 / 15) * 15);
}

public sealed record MetricQuery(HistoryRange Range, string Metric)
{
    public bool Valid => Range is { Valid: true } && Metric is "cpu" or "working" or "managed" or "ram"
        or "threads" or "disk" or "apiFree" or "originalsFree";
}

public sealed record MetricBucket(DateTimeOffset At, double Min, double Mean, double Max, long Count);
public sealed record MetricSummary(long Count, double? Min, double? Mean, double? Max, double? P95,
    double? PreviousMean, DateTimeOffset? FirstAt, DateTimeOffset? LastAt, long Instances);
public sealed record MetricSeries(MetricSummary Summary, IReadOnlyList<MetricBucket> Points, int BucketSeconds);

public sealed record EventQuery(HistoryRange Range, string? Term = null, string? Level = null, string? Kind = null,
    string? Method = null, int? Status = null, bool Slow = false, string? Order = null,
    int Page = 1, int PageSize = 25, string? Source = null)
{
    public bool Valid => Range is { Valid: true } && Page > 0 && PageSize is >= 1 and <= 200 &&
        Term is not { Length: > 256 } && Source is not { Length: > 512 } && Method is not { Length: > 32 } &&
        Level is null or "info" or "warning" or "error" or "critical" && Kind is null or "http" or "service" &&
        Status is null or (>= 100 and < 600) && Order is null or "newest" or "slowest";
}

public sealed record EventSummary(long Total, long Errors, long SlowCount, long? P95);
public sealed record SourceCount(string Source, long Count, long Errors);
public sealed record EventResults(EventSummary Summary, IReadOnlyList<OperationalEvent> Items,
    IReadOnlyList<SourceCount> Sources, IReadOnlyList<string> Methods, IReadOnlyList<int> Codes);
