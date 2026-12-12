using Sqm.Api.Auth;
using Sqm.Api.Operations;
using Sqm.Application.Identity;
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

        group.MapGet("/events", (HttpContext http, OperationalLog log) =>
        {
            http.Response.Headers.CacheControl = "private, no-store";
            return Results.Ok(log.Recent());
        }).WithName("RecentOperationalEvents");

        group.MapPost("/download", LogDownloads.OperationsAsync)
            .RequireAuthorization(PermissionPolicyProvider.Prefix + Permissions.DataExport)
            .WithName("DownloadOperationalLog");
    }

    private static async Task<IResult> SnapshotAsync(HttpContext http, ResourceMonitor monitor,
        DatabaseMonitor databases, TimeProvider clock, CancellationToken ct)
    {
        http.Response.Headers.CacheControl = "private, no-store";
        var stores = await databases.ReadAsync(ct).ConfigureAwait(false);
        var (runtime, history, volumes) = monitor.Read();
        return Results.Ok(new { at = clock.GetUtcNow(), runtime, history, volumes, databases = stores });
    }
}
