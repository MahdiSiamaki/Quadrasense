namespace Sqm.Application.Operations;

/// <summary>When the administrators are told something (ADR-029).</summary>
public sealed class SecurityNoticeOptions
{
    /// <summary>Configuration section name.</summary>
    public const string SectionName = "Security:Notices";

    /// <summary>How often conditions are looked for and waiting notices sent.</summary>
    public TimeSpan Interval { get; init; } = TimeSpan.FromMinutes(1);

    /// <summary>Failed sign-ins, across every account, that are worth a notice within <see cref="FailedSignInWindow"/>.</summary>
    /// <remarks>
    /// Twenty in ten minutes: well above a few people mistyping, and well below what guessing needs.
    /// The lockout and the captcha bound the guessing; this is about someone noticing it.
    /// </remarks>
    public int FailedSignIns { get; init; } = 20;

    /// <summary>The window failed sign-ins are counted over.</summary>
    public TimeSpan FailedSignInWindow { get; init; } = TimeSpan.FromMinutes(10);

    /// <summary>How long without a good backup is overdue: a day, and a margin for a slow one.</summary>
    public TimeSpan BackupOverdueAfter { get; init; } = TimeSpan.FromHours(26);

    /// <summary>How long before a system's secret expires its administrators are told (ADR-030).</summary>
    public TimeSpan SecretExpiryWarning { get; init; } = TimeSpan.FromDays(14);

    /// <summary>How long before the web address's certificate ends the administrators are told (ADR-042).</summary>
    /// <remarks>A month: a new one is asked for from the operator's own authority, by ticket.</remarks>
    public TimeSpan CertificateExpiryWarning { get; init; } = TimeSpan.FromDays(30);
}

/// <summary>What is looked for, with this deployment's thresholds.</summary>
/// <param name="FailedSignIns">Failed sign-ins worth a notice within the window.</param>
/// <param name="FailedSignInWindow">The window.</param>
/// <param name="BackupOverdueAfter">How long without a good backup is overdue.</param>
/// <param name="AuditExportEnabled">Whether a SIEM collector is configured.</param>
/// <param name="AuditExportAlertAfter">How long the collector may be unreachable.</param>
/// <param name="SecretExpiryWarning">How long before a client's secret expires to warn; 14 days when not given.</param>
/// <param name="CertificateEndsAt">When the web address's certificate ends, where that is known.</param>
/// <param name="CertificateExpiryWarning">How long before that to warn; 30 days when not given.</param>
public sealed record NoticeRules(
    int FailedSignIns,
    TimeSpan FailedSignInWindow,
    TimeSpan BackupOverdueAfter,
    bool AuditExportEnabled,
    TimeSpan AuditExportAlertAfter,
    TimeSpan? SecretExpiryWarning = null,
    DateTimeOffset? CertificateEndsAt = null,
    TimeSpan? CertificateExpiryWarning = null);

/// <summary>A notice to the administrators.</summary>
/// <param name="Id">Its id.</param>
/// <param name="Kind">What it is about.</param>
/// <param name="Subject">One line.</param>
/// <param name="Body">The message.</param>
/// <param name="RaisedAt">When it was raised.</param>
/// <param name="SentAt">When it reached somebody, if it has.</param>
/// <param name="Recipients">How many it reached.</param>
/// <param name="LastError">Why it has not, when it has not.</param>
public sealed record SecurityNotice(
    long Id,
    string Kind,
    string Subject,
    string Body,
    DateTimeOffset RaisedAt,
    DateTimeOffset? SentAt,
    int Recipients,
    string? LastError);

/// <summary>An administrator a notice can reach: only through a contact they proved.</summary>
public sealed record NoticeRecipient(string Username, string? Email, string? Phone, bool Persian = false);

/// <summary>The security notices and the conditions that raise them (ADR-029).</summary>
public interface ISecurityNoticeStore
{
    /// <summary>
    /// Leads the round across replicas, or <see langword="null"/> when another replica does; disposing
    /// the lease gives the lead up.
    /// </summary>
    Task<IAsyncDisposable?> TryLeadAsync(CancellationToken ct);

    /// <summary>Raises a notice for every condition that holds and has none yet. How many were raised.</summary>
    Task<int> RaiseDueAsync(NoticeRules rules, CancellationToken ct);

    /// <summary>Notices that have reached nobody yet, oldest first.</summary>
    Task<IReadOnlyList<SecurityNotice>> PendingAsync(int limit, CancellationToken ct);

    /// <summary>The active accounts holding system.admin, with only the contacts they proved.</summary>
    Task<IReadOnlyList<NoticeRecipient>> RecipientsAsync(CancellationToken ct);

    /// <summary>Records that a notice reached this many people.</summary>
    Task MarkSentAsync(long id, int recipients, CancellationToken ct);

    /// <summary>Records why a notice reached nobody this time; it stays waiting.</summary>
    Task RecordUndeliveredAsync(long id, string reason, bool attempted, CancellationToken ct);

    /// <summary>The newest notices, sent or waiting.</summary>
    Task<IReadOnlyList<SecurityNotice>> RecentAsync(int limit, CancellationToken ct);
}

/// <summary>One backup the backup job ran.</summary>
public sealed record BackupRun(
    long Id,
    string Status,
    DateTimeOffset StartedAt,
    DateTimeOffset? FinishedAt,
    string? File,
    long? SizeBytes,
    string? Sha256,
    string? Error);

/// <summary>Everything the metrics endpoint reports, read in one round trip.</summary>
public sealed class OperationsSnapshot
{
    /// <summary>The last chain check: intact, broken or unavailable; null before any.</summary>
    public string? ChainStatus { get; set; }

    /// <summary>When it ran, in Unix seconds.</summary>
    public double? ChainCheckedAt { get; set; }

    /// <summary>Entries it found sealed.</summary>
    public long ChainSealed { get; set; }

    /// <summary>Entries older than a minute it found unsealed.</summary>
    public long ChainUnsealed { get; set; }

    /// <summary>The newest seal.</summary>
    public long SealedThrough { get; set; }

    /// <summary>The newest seal delivered to the SIEM.</summary>
    public long SentThrough { get; set; }

    /// <summary>Since when sending to the SIEM has failed, in Unix seconds, while it fails.</summary>
    public double? ExportFailingSince { get; set; }

    /// <summary>When the last good backup finished, in Unix seconds.</summary>
    public double? BackupLastSuccess { get; set; }

    /// <summary>When the last failed backup finished, in Unix seconds.</summary>
    public double? BackupLastFailure { get; set; }

    /// <summary>The last good backup's size.</summary>
    public long? BackupLastSizeBytes { get; set; }

    /// <summary>When backups began to be expected, in Unix seconds.</summary>
    public double? BackupWatchSince { get; set; }

    /// <summary>Failed sign-ins in the last fifteen minutes.</summary>
    public long SignInFailures15m { get; set; }

    /// <summary>Accounts locked now.</summary>
    public long AccountsLocked { get; set; }

    /// <summary>Notices that have reached nobody yet.</summary>
    public long NoticesPending { get; set; }

    /// <summary>Active accounts that can manage users and roles.</summary>
    public long Administrators { get; set; }
}

/// <summary>An active integration client's secret and when it expires, in Unix seconds (ADR-030).</summary>
public sealed record SecretExpiry(string ClientId, double ExpiresAt);

/// <summary>The system's own state, for the metrics endpoint and the Security page (ADR-029).</summary>
public interface IOperationsStatus
{
    /// <summary>When each active integration client's secret expires.</summary>
    Task<IReadOnlyList<SecretExpiry>> SecretExpiriesAsync(CancellationToken ct);

    /// <summary>Every number the metrics endpoint reports.</summary>
    Task<OperationsSnapshot> SnapshotAsync(CancellationToken ct);

    /// <summary>The newest backups, and the watch row.</summary>
    Task<IReadOnlyList<BackupRun>> RecentBackupsAsync(int limit, CancellationToken ct);
}
