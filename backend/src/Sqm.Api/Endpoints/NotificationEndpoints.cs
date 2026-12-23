using Sqm.Api.Auth;
using Sqm.Application.Notifications;
using Sqm.Contracts.Notifications;

namespace Sqm.Api.Endpoints;

/// <summary>What a person is told, and what they choose to be told (NF-13).</summary>
/// <remarks>
/// No permission of its own: each kind carries the permission of the page it opens, and a person is told only
/// the kinds their permissions cover. The browser asks every minute from every page, and says when nobody is at
/// it, so the bell does not keep an unattended session signed in.
/// </remarks>
public static class NotificationEndpoints
{
    /// <summary>Registers the routes.</summary>
    public static IEndpointRouteBuilder MapNotificationEndpoints(this IEndpointRouteBuilder app)
    {
        ArgumentNullException.ThrowIfNull(app);

        var group = app.MapGroup("/api/v1/notifications").WithTags("Notifications")
            .RequireAuthorization(PermissionPolicyProvider.Authenticated);

        group.MapGet("/", ListAsync).WithName("ListNotifications")
            .WithSummary("What one is told, of the last 30 days, newest first.");
        group.MapPost("/read", ReadAsync).WithName("MarkNotificationsRead")
            .WithSummary("Marks some of them as read, or all.");
        group.MapGet("/choices", ChoicesAsync).WithName("GetNotificationChoices")
            .WithSummary("The kinds one may be told, and which are on.");
        group.MapPut("/choices", ChooseAsync).WithName("SaveNotificationChoices")
            .WithSummary("Turns kinds off, and every other one on.");

        return app;
    }

    private static async Task<IResult> ListAsync(HttpContext http, INotificationStore store, CancellationToken ct)
    {
        var user = CurrentUser.Require(http);
        var items = await store.ListAsync(user.UserId, NotificationKinds.For(user), ct).ConfigureAwait(false);
        return Results.Ok(new NotificationListResponse(items, items.Count(n => !n.Read)));
    }

    private static async Task<IResult> ReadAsync(
        MarkNotificationsRead request, HttpContext http, INotificationStore store, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(request);
        var user = CurrentUser.Require(http);
        await store.MarkReadAsync(user.UserId, NotificationKinds.For(user), request.Ids, ct).ConfigureAwait(false);
        return Results.NoContent();
    }

    private static async Task<IResult> ChoicesAsync(HttpContext http, INotificationStore store, CancellationToken ct)
    {
        var user = CurrentUser.Require(http);
        var off = await store.GetOffAsync(user.UserId, ct).ConfigureAwait(false);
        return Results.Ok(new NotificationChoicesResponse(
            [.. NotificationKinds.For(user).Select(kind => new NotificationChoice(kind, !off.Contains(kind)))]));
    }

    private static async Task<IResult> ChooseAsync(
        NotificationChoicesRequest request, HttpContext http, INotificationStore store, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(request);
        var user = CurrentUser.Require(http);

        if (request.Off is not { } off || off.Any(kind => NotificationKinds.All.All(k => k.Kind != kind)))
        {
            return Results.ValidationProblem(new Dictionary<string, string[]>(StringComparer.Ordinal)
            {
                ["off"] = ["The kinds to turn off, by their codes; an empty list turns every kind on."],
            });
        }

        await store.SaveOffAsync(user.UserId, NotificationKinds.For(user), [.. off.Distinct(StringComparer.Ordinal)], ct).ConfigureAwait(false);
        return Results.NoContent();
    }
}
