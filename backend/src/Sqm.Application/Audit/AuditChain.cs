using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace Sqm.Application.Audit;

/// <summary>
/// The tamper-evident chain over the audit trail: every entry sealed with an HMAC that also covers the
/// seal before it (ADR-028).
/// </summary>
/// <remarks>
/// <para>
/// <b>What it proves.</b> The application's database role may only add audit rows, never change them
/// (db/operational/grants). The chain covers what that grant cannot: a change made with the owner's or
/// a superuser's credentials, or to a restored copy. Each seal is
/// <c>HMAC-SHA256(key, previous seal, sequence number, the entry as stored)</c>, under a key the
/// database never holds. A changed entry no longer matches its seal; a removed entry leaves a seal
/// with nothing to match; a removed seal leaves a gap in the sequence; a forged seal needs the key.
/// </para>
/// <para>
/// <b>What it cannot prove alone.</b> That the newest entries were not removed together with their
/// seals: the end of a chain looks like any other end. That is why every seal also leaves the
/// database as it is made - on stdout and to the SIEM - and why the API remembers the highest
/// sequence number it has seen.
/// </para>
/// </remarks>
public static class AuditChain
{
    /// <summary>The previous seal of the first entry.</summary>
    public static readonly string Genesis = new('0', 64);

    private static readonly byte[] KeyInfo = "quadrasense audit chain v1"u8.ToArray();

    /// <summary>
    /// The chain's key, derived from the authenticator key, or <see langword="null"/> when there is
    /// none.
    /// </summary>
    /// <remarks>
    /// HKDF-SHA256 with its own label, so one secret in the server's configuration serves both and
    /// neither use can stand in for the other: knowing the chain key reveals nothing about the key that
    /// opens authenticator secrets. The cost is that the two change together - and a lost authenticator
    /// key is already the day every authenticator is set up again.
    /// </remarks>
    public static byte[]? DeriveKey(string? twoStepKeyBase64)
    {
        if (string.IsNullOrWhiteSpace(twoStepKeyBase64))
        {
            return null;
        }

        byte[] material;

        try
        {
            material = Convert.FromBase64String(twoStepKeyBase64.Trim());
        }
        catch (FormatException)
        {
            return null;
        }

        return material.Length < 32
            ? null
            : HKDF.DeriveKey(HashAlgorithmName.SHA256, material, 32, salt: [], info: KeyInfo);
    }

    /// <summary>Names a key without revealing it: which key sealed an entry.</summary>
    public static string KeyId(ReadOnlySpan<byte> key) =>
        "v1:" + Convert.ToHexStringLower(SHA256.HashData(key))[..16];

    /// <summary>The seal of one entry.</summary>
    public static byte[] Seal(ReadOnlySpan<byte> key, long seq, string previousMacHex, AuditChainRow entry)
    {
        ArgumentNullException.ThrowIfNull(previousMacHex);
        ArgumentNullException.ThrowIfNull(entry);

        var text = string.Create(CultureInfo.InvariantCulture,
            $"quadrasense-audit-v1\n{seq}\n{previousMacHex}\n{Canonical(entry)}");

        return HMACSHA256.HashData(key, Encoding.UTF8.GetBytes(text));
    }

    /// <summary>Whether a stored seal is the one this entry, at this place in the chain, would get.</summary>
    public static bool Matches(
        ReadOnlySpan<byte> key, long seq, string previousMacHex, AuditChainRow entry, ReadOnlySpan<byte> mac) =>
        CryptographicOperations.FixedTimeEquals(Seal(key, seq, previousMacHex, entry), mac);

    /// <summary>
    /// The entry as the seal covers it: every column as stored, in a fixed order, as a JSON array.
    /// </summary>
    /// <remarks>
    /// Every stored column and only stored columns, so a change to any of them shows and nothing
    /// derived for display can mask one: an import entry names its job, file and TAC version
    /// separately, although the page shows only one of them as its target. Times are whole
    /// microseconds since 1970, as PostgreSQL keeps them; JSON details are PostgreSQL's own normalised
    /// text of the <c>jsonb</c>, which does not change between reads.
    /// </remarks>
    public static string Canonical(AuditChainRow entry)
    {
        ArgumentNullException.ThrowIfNull(entry);

        object?[] fields = entry.Source == AuditChainRow.ImportSource
            ?
            [
                entry.Source, entry.EntryId, entry.OccurredMicros, entry.Actor, entry.Action,
                entry.JobId, entry.FileId, entry.TacVersionId, entry.SourceIp, entry.CorrelationId,
                entry.Detail,
            ]
            :
            [
                entry.Source, entry.EntryId, entry.OccurredMicros, entry.ActorUserId, entry.Actor,
                entry.Action, entry.Category, entry.Outcome, entry.TargetType, entry.TargetId,
                entry.TargetName, entry.SourceIp, entry.UserAgent, entry.CorrelationId, entry.Detail,
            ];

        return JsonSerializer.Serialize(fields);
    }

    /// <summary>
    /// One sealed entry as a JSON object: the line written to stdout and the body sent to the SIEM.
    /// </summary>
    public static string Describe(SealedAuditEntry sealedEntry)
    {
        ArgumentNullException.ThrowIfNull(sealedEntry);
        var e = sealedEntry.Entry;

        using var buffer = new MemoryStream();
        using (var json = new Utf8JsonWriter(buffer))
        {
            json.WriteStartObject();
            json.WriteNumber("seq", sealedEntry.Seq);
            json.WriteString("mac", sealedEntry.MacHex);
            json.WriteString("keyId", sealedEntry.KeyId);
            json.WriteString("source", e.Source);
            json.WriteNumber("id", e.EntryId);
            json.WriteString("occurredAt", e.OccurredAt.ToString("yyyy-MM-dd'T'HH:mm:ss.ffffff'Z'", CultureInfo.InvariantCulture));
            json.WriteString("actor", e.Actor);
            WriteNumberOrNull(json, "actorUserId", e.ActorUserId);
            json.WriteString("action", e.Action);
            json.WriteString("category", e.Category);
            json.WriteString("outcome", e.Outcome);
            json.WriteString("targetType", e.TargetType);
            json.WriteString("targetId", e.TargetId);
            json.WriteString("targetName", e.TargetName);
            json.WriteString("sourceIp", e.SourceIp);
            json.WriteString("userAgent", e.UserAgent);
            json.WriteString("correlationId", e.CorrelationId);
            json.WritePropertyName("detail");

            if (e.Detail is null)
            {
                json.WriteNullValue();
            }
            else
            {
                json.WriteRawValue(e.Detail);
            }

            json.WriteEndObject();
        }

        return Encoding.UTF8.GetString(buffer.ToArray());
    }

    private static void WriteNumberOrNull(Utf8JsonWriter json, string name, long? value)
    {
        if (value is { } number)
        {
            json.WriteNumber(name, number);
        }
        else
        {
            json.WriteNull(name);
        }
    }
}

/// <summary>An audit entry as the chain reads it, from either audit table.</summary>
/// <remarks>
/// A class with settable properties, for Dapper's property mapping (a positional record would have to
/// match every column by constructor position). Import entries have no outcome or user id of their
/// own; the category, outcome and target they are shown with are derived for display and are not
/// part of what the seal covers (<see cref="AuditChain.Canonical"/>).
/// </remarks>
public sealed class AuditChainRow
{
    /// <summary>An entry of <c>audit.event</c>.</summary>
    public const string EventSource = "event";

    /// <summary>An entry of <c>imports.import_audit</c>.</summary>
    public const string ImportSource = "import";

    /// <summary><see cref="EventSource"/> or <see cref="ImportSource"/>.</summary>
    public string Source { get; set; } = EventSource;

    /// <summary>The entry's id in its own table.</summary>
    public long EntryId { get; set; }

    /// <summary>When it happened, in whole microseconds since 1970.</summary>
    public long OccurredMicros { get; set; }

    /// <summary>When it happened.</summary>
    public DateTimeOffset OccurredAt =>
        DateTimeOffset.UnixEpoch.AddTicks(OccurredMicros * (TimeSpan.TicksPerMillisecond / 1000));

    /// <summary>The account that acted, when there was one.</summary>
    public long? ActorUserId { get; set; }

    /// <summary>Who acted, as named at the time.</summary>
    public string Actor { get; set; } = string.Empty;

    /// <summary>What they did.</summary>
    public string Action { get; set; } = string.Empty;

    /// <summary>The area.</summary>
    public string Category { get; set; } = string.Empty;

    /// <summary>success, failure or denied.</summary>
    public string Outcome { get; set; } = string.Empty;

    /// <summary>What was acted on.</summary>
    public string? TargetType { get; set; }

    /// <summary>Its id.</summary>
    public string? TargetId { get; set; }

    /// <summary>Its name at the time.</summary>
    public string? TargetName { get; set; }

    /// <summary>An import entry's job.</summary>
    public long? JobId { get; set; }

    /// <summary>An import entry's file.</summary>
    public long? FileId { get; set; }

    /// <summary>An import entry's TAC version.</summary>
    public long? TacVersionId { get; set; }

    /// <summary>The address it came from.</summary>
    public string? SourceIp { get; set; }

    /// <summary>The browser, for an entry that records one.</summary>
    public string? UserAgent { get; set; }

    /// <summary>The request it belongs to.</summary>
    public string? CorrelationId { get; set; }

    /// <summary>PostgreSQL's text of the <c>jsonb</c> detail.</summary>
    public string? Detail { get; set; }
}

/// <summary>An entry and its seal.</summary>
/// <param name="Seq">Its place in the chain, from 1, without gaps.</param>
/// <param name="MacHex">The seal.</param>
/// <param name="KeyId">Which key made it.</param>
/// <param name="Entry">The entry.</param>
public sealed record SealedAuditEntry(long Seq, string MacHex, string KeyId, AuditChainRow Entry);
