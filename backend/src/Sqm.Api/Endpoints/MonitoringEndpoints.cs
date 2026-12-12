using Sqm.Api.Auth;
using Sqm.Api.Operations;
using Sqm.Application.Identity;
using Sqm.Application.Operations;
using Sqm.Infrastructure.Operations;

namespace Sqm.Api.Endpoints;

public static class MonitoringEndpoints
{
    public static void MapMonitoringEndpoints(this IEndpointRouteBuilder app)
    {
        ArgumentNullException.ThrowIfNull(app);
        var group = app.MapGroup("/api/v1/monitoring")
            .WithTags("Monitoring")
            .RequireAuthorization(PermissionPolicyProvider.Prefix + Permissions.SystemAdmin);

        group.MapGet("/snapshot", SnapshotAsync)
            .WithName("MonitoringSnapshot")
            .WithSummary("Current API instance, recent process samples and application databases.");

        group.MapGet("/events", RecentAsync).WithName("RecentOperationalEvents");
        group.MapPost("/events/search", SearchAsync).WithName("SearchMonitoringEvents");
        group.MapPost("/history", HistoryAsync).WithName("MonitoringHistory");
        group.MapPost("/history/download", LogDownloads.HistoryAsync)
            .RequireAuthorization(PermissionPolicyProvider.Prefix + Permissions.DataExport)
            .WithName("DownloadMonitoringHistory");

        group.MapPost("/download", LogDownloads.OperationsAsync)
            .RequireAuthorization(PermissionPolicyProvider.Prefix + Permissions.DataExport)
            .WithName("DownloadOperationalLog");
    }

    private static async Task<IResult> RecentAsync(HttpContext http, OperationalLog log,
        PostgresMonitoringStore store, CancellationToken ct)
    {
        http.Response.Headers.CacheControl = "private, no-store";
        var stored = await store.RecentAsync(ct).ConfigureAwait(false);
        var recent = log.Recent().Concat(stored).DistinctBy(e => e.Id).OrderByDescending(e => e.At).ToList();
        return Results.Ok(recent.Where(e => e.Kind == "http").Take(1000)
            .Concat(recent.Where(e => e.Kind == "service").Take(250)).OrderByDescending(e => e.At));
    }

    private static async Task<IResult> SearchAsync(EventQuery query, HttpContext http, MonitoringBuffer buffer,
        PostgresMonitoringStore store, CancellationToken ct)
    {
        if (!query.Valid) return Results.BadRequest();
        http.Response.Headers.CacheControl = "private, no-store";
        var result = await store.SearchAsync(query, buffer.Instance, ct).ConfigureAwait(false);
        return Results.Ok(new { result, recording = buffer.Status() });
    }

    private static async Task<IResult> HistoryAsync(MetricQuery query, HttpContext http, MonitoringBuffer buffer,
        PostgresMonitoringStore store, CancellationToken ct)
    {
        if (!query.Valid) return Results.BadRequest();
        http.Response.Headers.CacheControl = "private, no-store";
        var result = await store.MetricsAsync(query, buffer.Instance, ct).ConfigureAwait(false);
        return Results.Ok(new { result, recording = buffer.Status() });
    }

    private static async Task<IResult> SnapshotAsync(HttpContext http, ResourceMonitor monitor, MonitoringBuffer buffer,
        DatabaseMonitor databases, PostgresMonitoringStore store, TimeProvider clock, CancellationToken ct)
    {
        http.Response.Headers.CacheControl = "private, no-store";
        var archiveTask = store.ArchiveAsync(ct);
        var stores = await databases.ReadAsync(ct).ConfigureAwait(false);
        var archive = await archiveTask.ConfigureAwait(false);
        var (runtime, history, volumes) = monitor.Read();
        return Results.Ok(new { at = clock.GetUtcNow(), runtime, history, volumes, databases = stores, recording = buffer.Status(), archive });
    }
}
