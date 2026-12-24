using System.Globalization;
using Sqm.Api.Auth;
using Sqm.Application.Identity;
using Sqm.Application.Notes;
using Sqm.Application.Planning;
using Sqm.Contracts.Notes;

namespace Sqm.Api.Endpoints;

/// <summary>The notes on days that every chart by day shows (NF-17).</summary>
public static class NoteEndpoints
{
    /// <summary>Registers the routes.</summary>
    public static IEndpointRouteBuilder MapNoteEndpoints(this IEndpointRouteBuilder app)
    {
        ArgumentNullException.ThrowIfNull(app);

        var group = app.MapGroup("/api/v1/notes").WithTags("Notes").RequireAuthorization(PermissionPolicyProvider.Authenticated);

        group.MapGet("/", ListAsync).WithName("ListDayNotes")
            .WithSummary("Every note, people's and the product's own, oldest day first.");
        group.MapPost("/", AddAsync).WithName("AddDayNote")
            .RequireAuthorization(PermissionPolicyProvider.Prefix + Permissions.NoteWrite)
            .WithSummary("Writes a note on a day.");
        group.MapDelete("/{id:long}", RemoveAsync).WithName("RemoveDayNote")
            .RequireAuthorization(PermissionPolicyProvider.Prefix + Permissions.NoteWrite)
            .WithSummary("Removes one's own note.");

        return app;
    }

    private static async Task<IResult> ListAsync(HttpContext http, IDayNoteStore store, IPlanningReader planning, CancellationToken ct) =>
        Results.Ok(await DayNotes.ListAsync(store, planning, CurrentUser.Require(http).UserId, ct).ConfigureAwait(false));

    private static async Task<IResult> AddAsync(
        DayNoteCreate request, HttpContext http, IDayNoteStore store, IAuditLog audit, TimeProvider clock, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(clock);
        var user = CurrentUser.Require(http);

        // Tomorrow is allowed: the server keeps UTC, and the day turns three and a half hours earlier in Tehran.
        if (request.Day is not { } day || day > DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime).AddDays(1))
        {
            return Refused("Choose a day", "The day the note is about, today or earlier.");
        }

        var text = DayNotes.Tidy(request.Text);
        if (text.Length is < DayNotes.MinLength or > DayNotes.MaxLength)
        {
            return Refused("Say what happened", "Write 3 to 120 characters.");
        }

        if (DayNotes.NamesSomebody(text))
        {
            return Refused("A note names nobody", "Everyone who sees a chart by day sees its notes. Leave out the number, the SIM or the handset.");
        }

        var id = await store.AddAsync(day, text, user.UserId, ct).ConfigureAwait(false);
        await audit.WriteAsync(Entry(user, http, "note.add", id, day), ct).ConfigureAwait(false);
        return Results.Created($"/api/v1/notes/{id}", new DayNoteCreated(id));
    }

    private static async Task<IResult> RemoveAsync(long id, HttpContext http, IDayNoteStore store, IAuditLog audit, CancellationToken ct)
    {
        var user = CurrentUser.Require(http);

        if (await store.RemoveAsync(id, user.UserId, ct).ConfigureAwait(false) is not { } day)
        {
            return Results.Problem(
                title: "Not your note",
                detail: "It was removed already, or somebody else wrote it.",
                statusCode: StatusCodes.Status404NotFound);
        }

        await audit.WriteAsync(Entry(user, http, "note.remove", id, day), ct).ConfigureAwait(false);
        return Results.NoContent();
    }

    private static IResult Refused(string title, string detail) =>
        Results.Problem(title: title, detail: detail, statusCode: StatusCodes.Status400BadRequest);

    // The day and the note's id, never its words: the trail is sealed, and a note may be removed for what it says.
    private static AuditEntry Entry(AuthenticatedUser user, HttpContext http, string action, long id, DateOnly day)
    {
        var context = CurrentUser.Context(http);
        return new AuditEntry(
            user.Username, action, AuditCategory.Data, AuditOutcome.Success, user.UserId, "note", CurrentUser.Id(id),
            Ip: context.Ip, UserAgent: context.UserAgent, CorrelationId: context.CorrelationId,
            Detail: new Dictionary<string, object?> { ["day"] = day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) });
    }
}
