using System.Globalization;
using System.Text.Json;
using Sqm.Api.Auth;
using Sqm.Api.Infrastructure;
using Sqm.Api.Operations;
using Sqm.Application.Identity;
using Sqm.Application.Operations;
using Sqm.Infrastructure.Operations;

namespace Sqm.Api.Endpoints;

public sealed record AuditDownload(AuditQuery Filters, string Format);
public sealed record OperationsDownload(Guid[]? Ids, string Format, EventQuery? Query = null);
public sealed record HistoryDownload(MetricQuery Query, string Format);

internal static class LogDownloads
{
    // One SELECT over the same predicate as the page. Paging through a live log can
    // repeat or miss entries between requests. Never return a silently truncated file.
    public static async Task<IResult> AuditAsync(AuditDownload request, IAuditLog audit, HttpContext http,
        CancellationToken ct)
    {
        if (request.Filters is not { } query || request.Format is not ("csv" or "json") ||
            query.From >= query.To || (query.Category is { } c && !Enum.IsDefined(c)) ||
            (query.Outcome is { } o && !Enum.IsDefined(o)))
            return Results.BadRequest();

        var page = await audit.QueryAsync(query with { Page = 1, Download = true }, ct).ConfigureAwait(false);
        if (page.Total > AuditQuery.DownloadLimit) return Results.StatusCode(StatusCodes.Status413PayloadTooLarge);
        return await SendAsync("audit", request.Format, page.Items,
            Persian(http)
                ? ["شناسه", "زمان UTC", "شناسه کاربر", "کاربر", "عملیات", "دسته", "نتیجه", "نوع مقصد", "شناسه مقصد", "مقصد", "نشانی مبدأ", "شناسه پیگیری", "جزئیات"]
                : ["ID", "UTC", "User ID", "Actor", "Action", "Category", "Outcome", "Target type", "Target ID", "Target", "Source IP", "Request ID", "Detail"],
            r => [r.EntryId, r.OccurredAt.UtcDateTime.ToString("O", CultureInfo.InvariantCulture), r.ActorUserId,
                r.ActorName, r.Action, r.Category, r.Outcome, r.TargetType, r.TargetId, r.TargetName, r.SourceIp,
                r.CorrelationId, r.Detail], audit, http, ct).ConfigureAwait(false);
    }

    public static async Task<IResult> HistoryAsync(HistoryDownload request, MonitoringBuffer buffer,
        PostgresMonitoringStore store, IAuditLog audit, HttpContext http, CancellationToken ct)
    {
        if (request.Query is not { Valid: true } query || request.Format is not ("csv" or "json"))
            return Results.BadRequest();
        var series = await store.MetricsAsync(query, buffer.Instance, ct).ConfigureAwait(false);
        var points = series.Points.Select(p => new
        {
            query.Metric, p.At, series.BucketSeconds, p.Min, p.Mean, p.Max, p.Count,
        }).ToList();
        return await SendAsync("monitoring-history", request.Format, points,
            Persian(http)
                ? ["شاخص", "شروع بازه UTC", "طول بازه به ثانیه", "کمینه", "میانگین", "بیشینه", "تعداد نمونه"]
                : ["Metric", "Interval start UTC", "Interval seconds", "Min", "Mean", "Max", "Samples"],
            p => [p.Metric, p.At.UtcDateTime.ToString("O", CultureInfo.InvariantCulture), p.BucketSeconds,
                p.Min, p.Mean, p.Max, p.Count], audit, http, ct).ConfigureAwait(false);
    }

    public static async Task<IResult> OperationsAsync(OperationsDownload request, OperationalLog log,
        PostgresMonitoringStore store, MonitoringBuffer buffer,
        IAuditLog audit, HttpContext http, CancellationToken ct)
    {
        if (request.Format is not ("csv" or "json")) return Results.BadRequest();
        IReadOnlyList<OperationalEvent> rows;
        if (request.Query is { Valid: true } query && request.Ids == null)
        {
            var result = await store.SearchAsync(query, buffer.Instance, ct, download: true).ConfigureAwait(false);
            if (result.Summary.Total > AuditQuery.DownloadLimit)
                return Results.StatusCode(StatusCodes.Status413PayloadTooLarge);
            rows = result.Items;
        }
        else if (request.Query == null && request.Ids is { Length: > 0 and <= 1250 })
        {
            // Existing clients can still export selections that have left the live tail.
            var ids = request.Ids.ToHashSet();
            var stored = await store.FindAsync(request.Ids, ct).ConfigureAwait(false);
            rows = stored.Concat(log.Recent().Where(e => ids.Contains(e.Id))).DistinctBy(e => e.Id)
                .OrderByDescending(e => e.At).ToList();
            if (rows.Count != ids.Count) return Results.Conflict();
        }
        else return Results.BadRequest();
        return await SendAsync("operations", request.Format, rows,
            Persian(http)
                ? ["شناسه", "زمان UTC", "نوع", "سطح", "منبع", "روش", "وضعیت", "میلی‌ثانیه", "درخواست", "پیگیری", "کد", "نوع خطا"]
                : ["ID", "UTC", "Kind", "Level", "Source", "Method", "Status", "ms", "Request ID", "Correlation ID", "Event code", "Exception type"],
            r => [r.Id, r.At.UtcDateTime.ToString("O", CultureInfo.InvariantCulture), r.Kind, r.Level, r.Source,
                r.Method, r.Status, r.ElapsedMs, r.RequestId, r.CorrelationId, r.EventCode, r.ExceptionType],
            audit, http, ct).ConfigureAwait(false);
    }

    private static bool Persian(HttpContext http) =>
        http.Request.Headers.AcceptLanguage.ToString().StartsWith("fa", StringComparison.OrdinalIgnoreCase);

    private static async Task<IResult> SendAsync<T>(string source, string format, IReadOnlyList<T> rows,
        string[] headers, Func<T, object?[]> cells, IAuditLog audit, HttpContext http, CancellationToken ct)
    {
        var user = CurrentUser.Require(http);
        var context = CurrentUser.Context(http);
        var bytes = format == "csv" ? CsvExport.Write(headers, rows.Select(cells))
            : JsonSerializer.SerializeToUtf8Bytes(rows, JsonSerializerOptions.Web);
        await audit.WriteAsync(new AuditEntry(user.Username, Permissions.DataExport, AuditCategory.Data,
            AuditOutcome.Success, user.UserId, TargetType: source, Ip: context.Ip, UserAgent: context.UserAgent,
            CorrelationId: context.CorrelationId,
            Detail: new Dictionary<string, object?>(StringComparer.Ordinal) { ["rows"] = rows.Count, ["format"] = format }), ct)
            .ConfigureAwait(false);
        http.Response.Headers.CacheControl = "private, no-store";
        return Results.File(bytes, format == "csv" ? "text/csv; charset=utf-8" : "application/json",
            FormattableString.Invariant($"{source}-{DateTime.UtcNow:yyyyMMdd-HHmmss}.{format}"));
    }
}
