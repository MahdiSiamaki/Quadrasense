using Sqm.Application.Identity;

namespace Sqm.Application.Audit;

/// <summary>The audit chain's state in the database: seals, checks and the SIEM's cursor (ADR-028).</summary>
public interface IAuditChainStore
{
    /// <summary>
    /// Seals entries that have no seal yet, in one transaction, and returns them; <see langword="null"/>
    /// when another process is sealing.
    /// </summary>
    /// <param name="key">The chain key.</param>
    /// <param name="keyId">Its name.</param>
    /// <param name="everything">Look through the whole trail, not only the last day.</param>
    /// <param name="limit">At most this many.</param>
    /// <param name="ct">Cancellation.</param>
    Task<IReadOnlyList<SealedAuditEntry>?> SealPendingAsync(
        byte[] key, string keyId, bool everything, int limit, CancellationToken ct);

    /// <summary>Walks the whole chain and records what it found.</summary>
    /// <param name="key">The chain key, or <see langword="null"/> when this server has none.</param>
    /// <param name="keyId">Its name.</param>
    /// <param name="highestSeen">The highest sequence number this process has seen: the chain may not be shorter.</param>
    /// <param name="ct">Cancellation.</param>
    Task<AuditIntegrity> VerifyAsync(byte[]? key, string? keyId, long highestSeen, CancellationToken ct);

    /// <summary>The last check recorded, by any process.</summary>
    Task<AuditIntegrity?> LatestCheckAsync(CancellationToken ct);

    /// <summary>
    /// Sends the next entries the SIEM has not had, and moves its cursor only once
    /// <paramref name="send"/> returns. The number sent; <see langword="null"/> when another process
    /// is sending.
    /// </summary>
    Task<int?> ExportNextAsync(
        int limit, Func<IReadOnlyList<SealedAuditEntry>, CancellationToken, Task> send, CancellationToken ct);

    /// <summary>Records that the collector could not be reached or refused, keeping when that began.</summary>
    Task RecordExportFailureAsync(string problem, CancellationToken ct);

    /// <summary>Records that the collector answered while there was nothing to send.</summary>
    Task RecordExportReachableAsync(CancellationToken ct);

    /// <summary>How far the SIEM has been sent, and whether sending is failing.</summary>
    Task<AuditExportState> ExportStateAsync(CancellationToken ct);

    /// <summary>Sends everything again from a sequence number on: for a collector that lost what it had.</summary>
    /// <returns>The sequence number sending will resume from.</returns>
    Task<long> ResendFromAsync(long fromSeq, string actor, AuthenticationContext context, CancellationToken ct);
}

/// <summary>What a check of the chain found.</summary>
/// <param name="Status">One of <see cref="AuditIntegrityStatus"/>.</param>
/// <param name="CheckedAt">When.</param>
/// <param name="Sealed">Entries sealed.</param>
/// <param name="Unsealed">Entries older than a minute with no seal yet.</param>
/// <param name="Unverifiable">Seals made under a key this server does not hold.</param>
/// <param name="FirstBrokenSeq">Where the chain first fails, when it does.</param>
/// <param name="Problem">What failed there.</param>
public sealed record AuditIntegrity(
    string Status,
    DateTimeOffset? CheckedAt,
    long Sealed,
    long Unsealed,
    long Unverifiable,
    long? FirstBrokenSeq,
    string? Problem);

/// <summary>The values of <see cref="AuditIntegrity.Status"/>.</summary>
public static class AuditIntegrityStatus
{
    /// <summary>Every seal matches its entry, in order, without gaps.</summary>
    public const string Intact = "intact";

    /// <summary>Something was changed or removed.</summary>
    public const string Broken = "broken";

    /// <summary>This server has no key, so nothing is sealed or checked.</summary>
    public const string Unavailable = "unavailable";

    /// <summary>No check has run yet.</summary>
    public const string Unchecked = "unchecked";
}

/// <summary>The SIEM export's cursor and health.</summary>
/// <param name="SentThrough">The last sequence number delivered.</param>
/// <param name="SealedThrough">The last sequence number sealed.</param>
/// <param name="LastSuccessAt">When entries were last delivered.</param>
/// <param name="FailingSince">When sending began to fail, while it is failing.</param>
/// <param name="LastError">What the last failure was.</param>
public sealed record AuditExportState(
    long SentThrough,
    long SealedThrough,
    DateTimeOffset? LastSuccessAt,
    DateTimeOffset? FailingSince,
    string? LastError);
