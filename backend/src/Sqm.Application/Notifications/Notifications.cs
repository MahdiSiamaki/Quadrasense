using Sqm.Application.Identity;
using Sqm.Contracts.Notifications;

namespace Sqm.Application.Notifications;

/// <summary>When people are told something (NF-13).</summary>
public sealed class NotificationOptions
{
    /// <summary>Configuration section name.</summary>
    public const string SectionName = "Notifications";

    /// <summary>How often the operational database is looked at: imports, requests, backups.</summary>
    public TimeSpan Interval { get; init; } = TimeSpan.FromMinutes(1);

    /// <summary>How often the results are looked at: flagged days, risk and planning runs.</summary>
    public TimeSpan ResultsInterval { get; init; } = TimeSpan.FromMinutes(5);

    /// <summary>The data falls behind when its newest day is older than this. The header's own limit.</summary>
    public int LateAfterDays { get; init; } = 45;

    /// <summary>
    /// A day is missing once a later one has been in for this long. Several days are often sent together, and
    /// not always in their order.
    /// </summary>
    public TimeSpan MissingAfter { get; init; } = TimeSpan.FromHours(6);

    /// <summary>
    /// How far back an event is still news. The first start tells the last week, not every failed import since
    /// the beginning.
    /// </summary>
    public TimeSpan TellWithin { get; init; } = TimeSpan.FromDays(7);
}

/// <summary>The kinds of notification, and who may be told each.</summary>
public static class NotificationKinds
{
    /// <summary>The newest day in the data is old.</summary>
    public const string FeedLate = "feedLate";

    /// <summary>A later day has arrived and this one has not.</summary>
    public const string FeedMissing = "feedMissing";

    /// <summary>A file could not be imported, or was quarantined.</summary>
    public const string ImportFailed = "importFailed";

    /// <summary>The gate holds a file until somebody decides.</summary>
    public const string ImportHeld = "importHeld";

    /// <summary>A check finds something out of line in a day's file.</summary>
    public const string DayFlagged = "dayFlagged";

    /// <summary>Risk signals are ready for a new day.</summary>
    public const string RiskReady = "riskReady";

    /// <summary>Network planning is ready for a new day.</summary>
    public const string PlanningReady = "planningReady";

    /// <summary>A colleague's request needs a second person.</summary>
    public const string ExportWaiting = "exportWaiting";

    /// <summary>One's own request is decided.</summary>
    public const string ExportDecided = "exportDecided";

    /// <summary>There is no recent good backup, or the last one failed.</summary>
    public const string BackupOverdue = "backupOverdue";

    /// <summary>Every kind, in the order they are offered, with the permissions of which one is enough.</summary>
    /// <remarks>
    /// The permission is that of the page a notification opens. A decision goes only to the person who asked,
    /// so its kind is offered to whoever can ask.
    /// </remarks>
    public static IReadOnlyList<(string Kind, IReadOnlyList<string> AnyOf)> All { get; } =
    [
        (FeedLate, [Permissions.ImportView]),
        (FeedMissing, [Permissions.ImportView]),
        (ImportFailed, [Permissions.ImportView]),
        (ImportHeld, [Permissions.ImportView]),
        (DayFlagged, [Permissions.ImportView]),
        (RiskReady, [Permissions.RiskView]),
        (PlanningReady, [Permissions.PlanningView]),
        (ExportWaiting, [Permissions.CampaignApprove]),
        (ExportDecided, [Permissions.DataExport, Permissions.CampaignExport]),
        (BackupOverdue, [Permissions.AuditView]),
    ];

    /// <summary>The kinds a person may be told.</summary>
    public static IReadOnlyList<string> For(AuthenticatedUser user)
    {
        ArgumentNullException.ThrowIfNull(user);
        return [.. All.Where(k => k.AnyOf.Any(user.Can)).Select(k => k.Kind)];
    }
}

/// <summary>Something that happened and is to be told once.</summary>
/// <param name="Kind">What kind of thing it is.</param>
/// <param name="Key">Names the event: the same key is told once, however often it is seen.</param>
/// <param name="Facts">Its facts.</param>
/// <param name="Path">The page it is about.</param>
/// <param name="At">When it happened.</param>
public sealed record NewNotification(string Kind, string Key, NotificationFacts Facts, string Path, DateTimeOffset At);

/// <summary>The notifications, who has read them, and who does not want them (operational migration 034).</summary>
public interface INotificationStore
{
    /// <summary>
    /// Leads the round across replicas, or <see langword="null"/> when another replica does; disposing
    /// the lease gives the lead up.
    /// </summary>
    Task<IAsyncDisposable?> TryLeadAsync(CancellationToken ct);

    /// <summary>Tells what the operational database shows and has not been told. How many were new.</summary>
    /// <param name="options">The limits.</param>
    /// <param name="backupOverdueAfter">How long without a good backup is overdue (<c>Security:Notices</c>).</param>
    /// <param name="ct">Cancellation.</param>
    Task<int> RaiseDueAsync(NotificationOptions options, TimeSpan backupOverdueAfter, CancellationToken ct);

    /// <summary>Tells events found elsewhere. How many were new.</summary>
    Task<int> RaiseAsync(IReadOnlyCollection<NewNotification> events, CancellationToken ct);

    /// <summary>Of these events, the ones already told.</summary>
    Task<IReadOnlySet<string>> KnownAsync(IReadOnlyCollection<string> keys, CancellationToken ct);

    /// <summary>The days whose file came in since then, and when.</summary>
    Task<IReadOnlyDictionary<DateOnly, DateTimeOffset>> ImportedDaysAsync(DateTimeOffset since, CancellationToken ct);

    /// <summary>What one person is told, of the last 30 days and newest first.</summary>
    /// <param name="userId">The person.</param>
    /// <param name="kinds">The kinds their permissions cover.</param>
    /// <param name="ct">Cancellation.</param>
    Task<IReadOnlyList<NotificationInfo>> ListAsync(long userId, IReadOnlyList<string> kinds, CancellationToken ct);

    /// <summary>Marks these as read by one person, or everything they are told.</summary>
    Task MarkReadAsync(long userId, IReadOnlyList<string> kinds, IReadOnlyList<long>? ids, CancellationToken ct);

    /// <summary>The kinds a person turned off.</summary>
    Task<IReadOnlySet<string>> GetOffAsync(long userId, CancellationToken ct);

    /// <summary>Turns these kinds off and the others on, among those the person may be told.</summary>
    /// <remarks>A kind outside <paramref name="kinds"/> keeps its choice, for the day the person may see it again.</remarks>
    Task SaveOffAsync(long userId, IReadOnlyList<string> kinds, IReadOnlyList<string> off, CancellationToken ct);
}
