namespace Sqm.Contracts.Notifications;

/// <summary>What happened, in facts. The browser writes the sentence, in the reader's language.</summary>
/// <remarks>Never a subscriber's identifier: the bell is on every page, whoever may see over a shoulder.</remarks>
/// <param name="Day">The day of data it is about.</param>
/// <param name="N">A count: days, entries or rows, by kind.</param>
/// <param name="File">The name of a file.</param>
/// <param name="Person">A colleague's name.</param>
/// <param name="Checks">The checks and measures that flagged a day, by code.</param>
/// <param name="Decision"><c>approved</c> or <c>rejected</c>.</param>
public sealed record NotificationFacts(
    string? Day = null, long? N = null, string? File = null, string? Person = null,
    IReadOnlyList<string>? Checks = null, string? Decision = null);

/// <summary>One thing that happened, as one person is told it.</summary>
/// <param name="Id">Its id.</param>
/// <param name="Kind">What kind of thing it is.</param>
/// <param name="RaisedAt">When it happened.</param>
/// <param name="Read">Read by this person, or nothing is left to do about it.</param>
/// <param name="Facts">Its facts.</param>
/// <param name="To">The page it is about, as a path in the application.</param>
public sealed record NotificationInfo(long Id, string Kind, DateTimeOffset RaisedAt, bool Read, NotificationFacts Facts, string To);

/// <summary>What the bell shows.</summary>
/// <param name="Items">The last 30 days, newest first.</param>
/// <param name="Unread">How many of them are not read.</param>
public sealed record NotificationListResponse(IReadOnlyList<NotificationInfo> Items, int Unread);

/// <summary>Marks notifications as read.</summary>
/// <param name="Ids">Which; null for all of them.</param>
public sealed record MarkNotificationsRead(IReadOnlyList<long>? Ids);

/// <summary>A kind this person may be told, and whether they are.</summary>
public sealed record NotificationChoice(string Kind, bool On);

/// <summary>What a person has chosen to be told.</summary>
/// <param name="Kinds">Only what their permissions let them see.</param>
public sealed record NotificationChoicesResponse(IReadOnlyList<NotificationChoice> Kinds);

/// <summary>Chooses what one is told.</summary>
/// <param name="Off">The kinds to turn off; every other one is on.</param>
public sealed record NotificationChoicesRequest(IReadOnlyList<string>? Off);
