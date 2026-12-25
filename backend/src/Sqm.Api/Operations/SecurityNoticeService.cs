using System.Globalization;
using Microsoft.Extensions.Options;
using Sqm.Application.Audit;
using Sqm.Application.Identity;
using Sqm.Application.Operations;

namespace Sqm.Api.Operations;

/// <summary>
/// Looks every minute for what the administrators must hear about, and sends it by e-mail or SMS to
/// every active holder of system.admin, through the contacts they proved (ADR-029).
/// </summary>
/// <remarks>
/// A notice that reaches nobody - no mail server or gateway configured yet, or no administrator with a
/// proved contact - waits in the table and is sent once one can carry it. The Security page shows it
/// meanwhile, with why it is waiting. One replica leads each round, by an advisory lock.
/// </remarks>
public sealed partial class SecurityNoticeService : BackgroundService
{
    private const int BriefLength = 160;

    [LoggerMessage(EventId = 4930, Level = LogLevel.Warning, Message = "Security notice raised: {Count} new")]
    private partial void LogRaised(int count);

    [LoggerMessage(EventId = 4931, Level = LogLevel.Warning, Message = "Security notice {Id} could not be sent to {Username}")]
    private partial void LogSendFailed(long id, string username, Exception exception);

    [LoggerMessage(EventId = 4932, Level = LogLevel.Error, Message = "The security notice round failed")]
    private partial void LogRoundFailed(Exception exception);

    private readonly ISecurityNoticeStore _store;
    private readonly IContactDelivery _delivery;
    private readonly SecurityNoticeOptions _options;
    private readonly SyslogOptions _syslog;
    private readonly WebCertificate _certificate;
    private readonly ILogger<SecurityNoticeService> _logger;

    /// <summary>Creates the service.</summary>
    public SecurityNoticeService(
        ISecurityNoticeStore store,
        IContactDelivery delivery,
        IOptions<SecurityNoticeOptions> options,
        IOptions<AuditOptions> audit,
        WebCertificate certificate,
        ILogger<SecurityNoticeService> logger)
    {
        ArgumentNullException.ThrowIfNull(options);
        ArgumentNullException.ThrowIfNull(audit);

        _store = store;
        _delivery = delivery;
        _options = options.Value;
        _syslog = audit.Value.Syslog;
        _certificate = certificate;
        _logger = logger;
    }

    /// <inheritdoc />
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await RoundAsync(stoppingToken).ConfigureAwait(false);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                LogRoundFailed(ex);
            }

            try
            {
                await Task.Delay(_options.Interval, stoppingToken).ConfigureAwait(false);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }

    /// <summary>One round: raise what is due, send what waits. Public for the tests.</summary>
    public async Task RoundAsync(CancellationToken ct)
    {
        await using var lead = await _store.TryLeadAsync(ct).ConfigureAwait(false);

        if (lead is null)
        {
            return;
        }

        var raised = await _store.RaiseDueAsync(new NoticeRules(
            _options.FailedSignIns, _options.FailedSignInWindow, _options.BackupOverdueAfter,
            _syslog.IsConfigured, _syslog.AlertAfter, _options.SecretExpiryWarning,
            await _certificate.EndsAtAsync(ct).ConfigureAwait(false), _options.CertificateExpiryWarning), ct)
            .ConfigureAwait(false);

        if (raised > 0)
        {
            LogRaised(raised);
        }

        await DeliverAsync(ct).ConfigureAwait(false);
    }

    private async Task DeliverAsync(CancellationToken ct)
    {
        var pending = await _store.PendingAsync(20, ct).ConfigureAwait(false);

        if (pending.Count == 0)
        {
            return;
        }

        var email = _delivery.IsAvailable(ContactChannel.Email);
        var sms = _delivery.IsAvailable(ContactChannel.Sms);

        if (!email && !sms)
        {
            foreach (var notice in pending)
            {
                await _store.RecordUndeliveredAsync(notice.Id,
                    "Waiting: no mail server or SMS gateway is configured.", attempted: false, ct).ConfigureAwait(false);
            }

            return;
        }

        var recipients = (await _store.RecipientsAsync(ct).ConfigureAwait(false))
            .Where(r => (email && r.Email is not null) || (sms && r.Phone is not null))
            .ToList();

        if (recipients.Count == 0)
        {
            foreach (var notice in pending)
            {
                await _store.RecordUndeliveredAsync(notice.Id,
                    "Waiting: no administrator has proved an e-mail address or phone number this system can reach.",
                    attempted: false, ct).ConfigureAwait(false);
            }

            return;
        }

        foreach (var notice in pending)
        {
            var reached = 0;
            string? failure = null;

            foreach (var person in recipients)
            {
                // E-mail where there is one, SMS otherwise: one message a person, not two.
                var (channel, destination) = email && person.Email is not null
                    ? (ContactChannel.Email, person.Email)
                    : (ContactChannel.Sms, person.Phone!);

                try
                {
                    var message = Message(notice, person.Persian);
                    await _delivery.SendAsync(channel, destination, message, ct).ConfigureAwait(false);
                    reached++;
                }
                catch (ContactDeliveryException ex)
                {
                    failure = ex.Message;
                    LogSendFailed(notice.Id, person.Username, ex);
                }
            }

            if (reached > 0)
            {
                await _store.MarkSentAsync(notice.Id, reached, ct).ConfigureAwait(false);
            }
            else
            {
                await _store.RecordUndeliveredAsync(notice.Id,
                    "Not sent: " + (failure ?? "every attempt failed."), attempted: true, ct).ConfigureAwait(false);
            }
        }
    }

    /// <summary>The recipient’s language, with a one-part SMS brief.</summary>
    /// <remarks>
    /// A brief that is too long is cut with three dots, not an ellipsis: '…' is not in the SMS default alphabet.
    /// One of them turns the whole text into UCS-2, where 160 characters take three paid parts, or arrives as
    /// '?' from a sender that keeps to the default alphabet, as the SMPP sender does.
    /// </remarks>
    public static OutgoingMessage Message(SecurityNotice notice, bool persian = false)
    {
        ArgumentNullException.ThrowIfNull(notice);

        var raised = notice.RaisedAt.UtcDateTime.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture);
        if (persian)
        {
            // Keep the original incident detail, including identifiers and diagnostic text, intact.
            var title = notice.Kind switch
            {
                "sign_in_failures" => "ورودهای ناموفق متعدد",
                "account_locked" => "حسابی قفل شد",
                "audit_chain_broken" => "تغییر در سوابق ممیزی",
                "audit_export_down" => "اختلال در ارسال ممیزی",
                "backup_failed" => "شکست پشتیبان‌گیری",
                "backup_overdue" => "تأخیر در پشتیبان‌گیری",
                "client_secret_expiring" => "انقضای رمز کلاینت",
                "web_certificate_expiring" => "انقضای گواهی وب",
                _ => "هشدار امنیتی",
            };
            return new OutgoingMessage(
                $"هشدار امنیتی Quadrasense — {title}",
                $"{title}\n\n\u2068{notice.Body}\u2069\n\nزمان ثبت \u2066{raised} UTC\u2069. جزئیات را در صفحهٔ امنیت ببینید.",
                $"Quadrasense، {title}. صفحهٔ امنیت را ببینید.")
            {
                LatinBrief = Message(notice).Brief,
            };
        }

        var brief = $"Quadrasense: {notice.Subject}. {notice.Body}";

        return new OutgoingMessage(
            $"Quadrasense security: {notice.Subject}",
            $"{notice.Body}\n\nRaised {raised} UTC. Every notice is listed on the Security page.",
            brief.Length <= BriefLength ? brief : brief[..(BriefLength - 3)] + "...");
    }
}
