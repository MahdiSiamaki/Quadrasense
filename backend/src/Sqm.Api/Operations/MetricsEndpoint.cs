using System.Globalization;
using System.Text;
using Microsoft.Extensions.Options;
using Sqm.Application.Audit;
using Sqm.Application.Operations;

namespace Sqm.Api.Operations;

/// <summary>Where Prometheus scrapes, and what it may read (ADR-029).</summary>
public sealed class MetricsOptions
{
    /// <summary>Configuration section name.</summary>
    public const string SectionName = "Metrics";

    /// <summary>
    /// The port the metrics answer on, and only on it: never the port nginx forwards to, so the
    /// numbers are reachable inside the deployment's network and never from a browser.
    /// </summary>
    public int Port { get; init; } = 9464;

    /// <summary>How long one reading is served to every scrape.</summary>
    public TimeSpan CacheFor { get; init; } = TimeSpan.FromSeconds(15);
}

/// <summary>The Prometheus text format of the system's own state (MCI red line §2-1 row 10).</summary>
/// <remarks>
/// <para>
/// Written by hand rather than through a metrics library: a dozen gauges read from the database on a
/// scrape, which the text format makes a few lines each, and no package whose current Prometheus
/// exporter for ASP.NET is still a pre-release.
/// </para>
/// <para>
/// <b>Not through nginx, and not on the API's port.</b> The route answers only on a connection made to
/// <see cref="MetricsOptions.Port"/> - checked against the socket, not the Host header, which a client
/// writes. nginx forwards only to 8080, so the numbers stay inside the deployment's network, where a
/// ServiceMonitor (OpenShift) or a Prometheus beside the stack reads them.
/// </para>
/// </remarks>
public sealed class MetricsEndpoint : IDisposable
{
    private readonly IOperationsStatus _status;
    private readonly IOptions<MetricsOptions> _options;
    private readonly IOptions<AuditOptions> _audit;
    private readonly WebCertificate _certificate;
    private readonly SemaphoreSlim _reading = new(1, 1);
    private (DateTimeOffset At, string Text)? _cached;

    /// <summary>Creates the endpoint.</summary>
    public MetricsEndpoint(
        IOperationsStatus status, IOptions<MetricsOptions> options, IOptions<AuditOptions> audit, WebCertificate certificate)
    {
        _status = status;
        _options = options;
        _audit = audit;
        _certificate = certificate;
    }

    /// <summary>Keeps the metrics port to the metrics and the health probes. First in the pipeline.</summary>
    /// <remarks>
    /// Kestrel serves every route on every port it listens on, so without this the port would answer the whole API to
    /// whoever may reach it - and it speaks plain HTTP, also where the API's own port is encrypted (OpenShift).
    /// </remarks>
    public static void Guard(IApplicationBuilder app)
    {
        ArgumentNullException.ThrowIfNull(app);

        var port = app.ApplicationServices.GetRequiredService<IOptions<MetricsOptions>>().Value.Port;

        app.Use((http, next) =>
        {
            if (http.Connection.LocalPort != port
                || http.Request.Path.StartsWithSegments("/metrics", StringComparison.Ordinal)
                || http.Request.Path.StartsWithSegments("/health", StringComparison.Ordinal))
            {
                return next(http);
            }

            http.Response.StatusCode = StatusCodes.Status404NotFound;
            return Task.CompletedTask;
        });
    }

    /// <summary>Maps <c>/metrics</c>.</summary>
    public static void Map(IEndpointRouteBuilder app)
    {
        ArgumentNullException.ThrowIfNull(app);

        // The journal scrape must still work when the database-backed scrape cannot finish.
        app.MapGet("/metrics", async (HttpContext http, MetricsEndpoint metrics, MonitoringBuffer buffer, CancellationToken ct) =>
            http.Connection.LocalPort != metrics._options.Value.Port
                ? Results.NotFound()
                : Results.Text(http.Request.Query["scope"] == "recording"
                    ? buffer.Metrics()
                    : await metrics.RenderAsync(ct).ConfigureAwait(false),
                    "text/plain; version=0.0.4; charset=utf-8"))
            .AllowAnonymous()
            .ExcludeFromDescription();
    }

    /// <summary>The text Prometheus reads, from a reading at most <see cref="MetricsOptions.CacheFor"/> old.</summary>
    public async Task<string> RenderAsync(CancellationToken ct)
    {
        await _reading.WaitAsync(ct).ConfigureAwait(false);

        try
        {
            if (_cached is { } cached && DateTimeOffset.UtcNow - cached.At < _options.Value.CacheFor)
            {
                return cached.Text;
            }

            var text = Render(
                await _status.SnapshotAsync(ct).ConfigureAwait(false), _audit.Value.Syslog.IsConfigured,
                await _status.SecretExpiriesAsync(ct).ConfigureAwait(false),
                await _certificate.EndsAtAsync(ct).ConfigureAwait(false));
            _cached = (DateTimeOffset.UtcNow, text);
            return text;
        }
        finally
        {
            _reading.Release();
        }
    }

    /// <inheritdoc />
    public void Dispose() => _reading.Dispose();

    /// <summary>Formats one reading. Public for the tests.</summary>
    public static string Render(
        OperationsSnapshot s, bool exportEnabled, IReadOnlyList<SecretExpiry>? secrets = null,
        DateTimeOffset? certificateEndsAt = null)
    {
        ArgumentNullException.ThrowIfNull(s);

        var text = new StringBuilder();

        if (s.ChainStatus is "intact" or "broken")
        {
            Gauge(text, "quadrasense_audit_chain_intact",
                "1 when every audit entry matched its seal at the last check, 0 when the chain is broken (ADR-028).",
                s.ChainStatus == "intact" ? 1 : 0);
        }

        Gauge(text, "quadrasense_audit_chain_last_check_timestamp_seconds",
            "When the audit chain was last checked.", s.ChainCheckedAt);
        Gauge(text, "quadrasense_audit_chain_sealed_entries", "Audit entries sealed, at the last check.", s.ChainSealed);
        Gauge(text, "quadrasense_audit_chain_unsealed_entries",
            "Audit entries older than a minute with no seal, at the last check.", s.ChainUnsealed);

        Gauge(text, "quadrasense_audit_export_enabled", "1 when a SIEM collector is configured.", exportEnabled ? 1 : 0);

        if (exportEnabled)
        {
            Gauge(text, "quadrasense_audit_export_failing", "1 while sending the audit trail to the SIEM fails.",
                s.ExportFailingSince is null ? 0 : 1);
            Gauge(text, "quadrasense_audit_export_failing_since_timestamp_seconds",
                "Since when sending to the SIEM has failed.", s.ExportFailingSince);
            Gauge(text, "quadrasense_audit_export_backlog_entries", "Sealed audit entries not yet delivered to the SIEM.",
                Math.Max(0, s.SealedThrough - s.SentThrough));
        }

        Gauge(text, "quadrasense_backup_last_success_timestamp_seconds",
            "When the last good backup finished - or, before any, when backups began to be expected (ADR-029).",
            s.BackupLastSuccess ?? s.BackupWatchSince);
        Gauge(text, "quadrasense_backup_last_failure_timestamp_seconds", "When the last failed backup finished.",
            s.BackupLastFailure);
        Gauge(text, "quadrasense_backup_last_size_bytes", "The size of the last good backup.", s.BackupLastSizeBytes);

        Gauge(text, "quadrasense_sign_in_failures_15m", "Failed sign-ins in the last fifteen minutes.", s.SignInFailures15m);
        Gauge(text, "quadrasense_accounts_locked", "Accounts locked by failed sign-ins now.", s.AccountsLocked);
        Gauge(text, "quadrasense_security_notices_pending", "Security notices that have reached nobody yet.", s.NoticesPending);
        Gauge(text, "quadrasense_administrators",
            "Active accounts that can manage users and roles: one is worth a warning (ADR-027).", s.Administrators);
        Gauge(text, "quadrasense_web_certificate_expiry_timestamp_seconds",
            "When the certificate the web address presents ends (ADR-042).", certificateEndsAt?.ToUnixTimeSeconds());

        if (secrets is { Count: > 0 })
        {
            const string name = "quadrasense_integration_client_secret_expiry_timestamp_seconds";
            text.Append("# HELP ").Append(name).Append(" When each active integration client's secret expires (ADR-030).\n");
            text.Append("# TYPE ").Append(name).Append(" gauge\n");

            foreach (var secret in secrets)
            {
                text.Append(name).Append("{client=\"").Append(Label(secret.ClientId)).Append("\"} ")
                    .Append(secret.ExpiresAt.ToString("R", CultureInfo.InvariantCulture)).Append('\n');
            }
        }

        return text.ToString();
    }

    /// <summary>A label value as the text format wants it: backslash, quote and newline escaped.</summary>
    private static string Label(string value) =>
        value.Replace("\\", "\\\\", StringComparison.Ordinal)
            .Replace("\"", "\\\"", StringComparison.Ordinal)
            .Replace("\n", "\\n", StringComparison.Ordinal);

    private static void Gauge(StringBuilder text, string name, string help, double? value)
    {
        if (value is not { } v)
        {
            return;
        }

        text.Append("# HELP ").Append(name).Append(' ').Append(help).Append('\n');
        text.Append("# TYPE ").Append(name).Append(" gauge\n");
        text.Append(name).Append(' ').Append(v.ToString("R", CultureInfo.InvariantCulture)).Append('\n');
    }
}
