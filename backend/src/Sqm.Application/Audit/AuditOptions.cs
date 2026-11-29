using System.Globalization;
using System.Text;

namespace Sqm.Application.Audit;

/// <summary>The audit trail's chain and where it is sent (ADR-028).</summary>
public sealed class AuditOptions
{
    /// <summary>Configuration section name.</summary>
    public const string SectionName = "Audit";

    /// <summary>How often new entries are sealed.</summary>
    /// <remarks>
    /// The window in which a new entry is not yet sealed, and so could be changed without the chain
    /// showing it. Seconds: an entry is written by a request and sealed before anyone could reach it.
    /// </remarks>
    public TimeSpan SealInterval { get; init; } = TimeSpan.FromSeconds(5);

    /// <summary>How often the whole chain is checked.</summary>
    public TimeSpan VerifyInterval { get; init; } = TimeSpan.FromHours(1);

    /// <summary>The SOC's syslog / SIEM collector. Off until a host is set.</summary>
    public SyslogOptions Syslog { get; init; } = new();
}

/// <summary>A syslog collector: MCI's red line §2-4 row 1 asks for the audit trail in the SOC's SIEM.</summary>
public sealed class SyslogOptions
{
    /// <summary>The collector. Empty turns the export off.</summary>
    public string? Host { get; init; }

    /// <summary>Its port; empty means 6514 for TLS (RFC 5425) and 514 otherwise.</summary>
    public int? Port { get; init; }

    /// <summary><c>Tls</c>, <c>Tcp</c> or <c>Udp</c>.</summary>
    /// <remarks>
    /// TLS by default: an audit trail crossing the network in clear names who looked up whom. UDP
    /// exists for a collector that speaks nothing else, and cannot know what was lost.
    /// </remarks>
    public SyslogProtocol Protocol { get; init; } = SyslogProtocol.Tls;

    /// <summary><c>Rfc5424</c> (a syslog header, the entry as JSON) or <c>Json</c> (the entry alone).</summary>
    public SyslogFormat Format { get; init; } = SyslogFormat.Rfc5424;

    /// <summary>
    /// Over TCP and TLS: <c>OctetCounting</c> (RFC 6587, a length before each message) or
    /// <c>LineFeed</c> (a newline after each).
    /// </summary>
    public SyslogFraming Framing { get; init; } = SyslogFraming.OctetCounting;

    /// <summary>The APP-NAME of each message.</summary>
    public string AppName { get; init; } = "quadrasense";

    /// <summary>The HOSTNAME of each message; empty means the machine's own.</summary>
    public string? Hostname { get; init; }

    /// <summary>The syslog facility: 13, "log audit", by default.</summary>
    public int Facility { get; init; } = 13;

    /// <summary>A PEM file of the CA that signed the collector's certificate, when the system does not trust it.</summary>
    public string? TrustedCaPath { get; init; }

    /// <summary>A PEM certificate to present, for a collector that asks for one.</summary>
    public string? ClientCertificatePath { get; init; }

    /// <summary>Its PEM private key.</summary>
    public string? ClientKeyPath { get; init; }

    /// <summary>Entries sent per round.</summary>
    public int BatchSize { get; init; } = 200;

    /// <summary>How long a connection or a send may take.</summary>
    public TimeSpan Timeout { get; init; } = TimeSpan.FromSeconds(10);

    /// <summary>How long the collector may be unreachable before the administrators are told.</summary>
    public TimeSpan AlertAfter { get; init; } = TimeSpan.FromMinutes(15);

    /// <summary>Whether a collector is configured.</summary>
    public bool IsConfigured => !string.IsNullOrWhiteSpace(Host);

    /// <summary>The port used.</summary>
    public int EffectivePort => Port ?? (Protocol == SyslogProtocol.Tls ? 6514 : 514);

    /// <summary>Where entries go, for the status page: never a credential.</summary>
    public string Describe() => IsConfigured
        ? string.Create(CultureInfo.InvariantCulture, $"{Host}:{EffectivePort} ({Protocol}, {Format})")
        : "off";
}

/// <summary>How entries reach the collector.</summary>
public enum SyslogProtocol
{
    /// <summary>TCP with TLS 1.2 or 1.3 (RFC 5425).</summary>
    Tls,

    /// <summary>Plain TCP (RFC 6587).</summary>
    Tcp,

    /// <summary>UDP (RFC 5426): one datagram per entry, nothing confirmed.</summary>
    Udp,
}

/// <summary>What each message is.</summary>
public enum SyslogFormat
{
    /// <summary>An RFC 5424 header, then the entry as JSON.</summary>
    Rfc5424,

    /// <summary>The entry as JSON, nothing else.</summary>
    Json,
}

/// <summary>Where one message ends on a stream.</summary>
public enum SyslogFraming
{
    /// <summary>The length and a space before each message (RFC 6587 3.4.1, RFC 5425).</summary>
    OctetCounting,

    /// <summary>A newline after each message.</summary>
    LineFeed,
}

/// <summary>Turns a sealed entry into what a collector receives.</summary>
public static class SyslogMessage
{
    /// <summary>The message: an RFC 5424 line, or the JSON alone.</summary>
    /// <remarks>
    /// RFC 5424's own structured data carries the chain's sequence number (<c>meta sequenceId</c>, an
    /// IANA-registered parameter, so a collector can see a gap) and the product (<c>origin</c>). The
    /// entry itself, seal included, is the message as JSON: every SIEM parses that, and no private
    /// enterprise number is needed to name structured-data elements of our own.
    /// </remarks>
    public static string Format(SealedAuditEntry entry, SyslogOptions options, string hostname)
    {
        ArgumentNullException.ThrowIfNull(entry);
        ArgumentNullException.ThrowIfNull(options);

        var body = AuditChain.Describe(entry);

        if (options.Format == SyslogFormat.Json)
        {
            return body;
        }

        // Notice for what succeeded, warning for a failure or a refusal.
        var severity = entry.Entry.Outcome == "success" ? 5 : 4;
        var priority = (Math.Clamp(options.Facility, 0, 23) * 8) + severity;
        var timestamp = entry.Entry.OccurredAt.ToString("yyyy-MM-dd'T'HH:mm:ss.ffffff'Z'", CultureInfo.InvariantCulture);
        var sequenceId = ((entry.Seq - 1) % int.MaxValue) + 1;

        return string.Create(CultureInfo.InvariantCulture,
            $"<{priority}>1 {timestamp} {Token(hostname, 255)} {Token(options.AppName, 48)} - "
            + $"{Token(entry.Entry.Action, 32)} [meta sequenceId=\"{sequenceId}\"][origin software=\"Quadrasense\"] {body}");
    }

    /// <summary>The bytes on the wire, framed for the protocol.</summary>
    public static byte[] Frame(string message, SyslogProtocol protocol, SyslogFraming framing)
    {
        ArgumentNullException.ThrowIfNull(message);

        var bytes = Encoding.UTF8.GetBytes(message);

        if (protocol == SyslogProtocol.Udp)
        {
            return bytes;
        }

        if (framing == SyslogFraming.LineFeed)
        {
            return [.. bytes, (byte)'\n'];
        }

        var length = Encoding.ASCII.GetBytes(bytes.Length.ToString(CultureInfo.InvariantCulture) + " ");
        return [.. length, .. bytes];
    }

    /// <summary>A header field: printable ASCII without spaces, at most so long, or "-" when empty.</summary>
    private static string Token(string? value, int maxLength)
    {
        if (string.IsNullOrEmpty(value))
        {
            return "-";
        }

        var printable = new string([.. value.Where(c => c is > ' ' and <= '~').Take(maxLength)]);
        return printable.Length == 0 ? "-" : printable;
    }
}
