using Microsoft.Extensions.Logging;
using Sqm.Application.Identity;

namespace Sqm.Infrastructure.Identity.Delivery;

/// <summary>Sends each message down the channel it asks for, if that channel is configured.</summary>
public sealed partial class ContactDelivery : IContactDelivery, IDisposable
{
    [LoggerMessage(EventId = 4230, Level = LogLevel.Warning,
        Message = "DEVELOPMENT ONLY, not sent. {Channel} to {Destination}: {Text}")]
    private partial void LogMessage(ContactChannel channel, string destination, string text);

    [LoggerMessage(EventId = 4231, Level = LogLevel.Warning,
        Message = "Auth:Delivery:WriteToLog is set outside Development and is ignored.")]
    private partial void LogRefused();

    [LoggerMessage(EventId = 4232, Level = LogLevel.Warning,
        Message = "SMS through MCI's Bulk Sender is off: Auth:Delivery:BulkSender is partly set, and {Missing} is empty.")]
    private partial void LogBulkSenderIncomplete(string missing);

    [LoggerMessage(EventId = 4233, Level = LogLevel.Warning,
        Message = "MCI's Bulk Sender is reached over plain HTTP: its account's password and every code cross the network in clear. Use HTTPS if MCI offers it.")]
    private partial void LogBulkSenderInClear();

    private readonly SmtpEmailSender? _email;
    private readonly ISmsSender? _sms;
    private readonly bool _writeToLog;
    private readonly bool _latinSmsOnly;
    private readonly ILogger<ContactDelivery> _logger;

    /// <summary>Creates the delivery.</summary>
    /// <param name="options">What is configured.</param>
    /// <param name="isDevelopment">Whether this process may write a code to its log.</param>
    /// <param name="logger">The log.</param>
    /// <param name="smsHandler">Stands in for the network in a test.</param>
    public ContactDelivery(
        DeliveryOptions options,
        bool isDevelopment,
        ILogger<ContactDelivery> logger,
        HttpMessageHandler? smsHandler = null)
    {
        ArgumentNullException.ThrowIfNull(options);

        _logger = logger;
        _email = options.Email.IsConfigured ? new SmtpEmailSender(options.Email) : null;
        _sms = SmsSender(options, smsHandler);
        _latinSmsOnly = _sms is SmppSmsSender && options.Smpp.DataCoding != 8;
        _writeToLog = options.WriteToLog && isDevelopment;

        if (options.WriteToLog && !isDevelopment)
        {
            LogRefused();
        }
    }

    /// <inheritdoc />
    public bool IsAvailable(ContactChannel channel) => _writeToLog || channel switch
    {
        ContactChannel.Email => _email is not null,
        ContactChannel.Sms => _sms is not null,
        _ => false,
    };

    /// <inheritdoc />
    public async Task SendAsync(
        ContactChannel channel, string destination, OutgoingMessage message, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(message);

        if (_writeToLog)
        {
            LogMessage(channel, destination, message.Text);
            return;
        }

        switch (channel)
        {
            case ContactChannel.Email when _email is not null:
                await _email.SendAsync(destination, message, ct).ConfigureAwait(false);
                break;

            case ContactChannel.Sms when _sms is not null:
                var brief = _latinSmsOnly ? message.LatinBrief ?? message.Brief : message.Brief;
                await _sms.SendAsync(destination, brief ?? message.Text, ct)
                    .ConfigureAwait(false);
                break;

            default:
                throw new ContactDeliveryException($"{channel} is not configured.");
        }
    }

    /// <inheritdoc />
    public void Dispose() => _sms?.Dispose();

    /// <summary>
    /// MCI's Bulk Sender when it is set, which carries the short code MCI gives this system (ADR-032); SMPP
    /// when that is set; an HTTP gateway otherwise.
    /// </summary>
    private ISmsSender? SmsSender(DeliveryOptions options, HttpMessageHandler? handler)
    {
        if (options.BulkSender.IsConfigured)
        {
            var bulk = new BulkSenderSmsSender(options.BulkSender, handler);

            if (bulk.IsInClear)
            {
                LogBulkSenderInClear();
            }

            return bulk;
        }

        if (options.BulkSender.IsPartlyConfigured)
        {
            LogBulkSenderIncomplete(string.Join(", ", options.BulkSender.MissingSettings()));
        }

        return options.Smpp.IsConfigured
            ? new SmppSmsSender(options.Smpp)
            : options.Sms.IsConfigured ? new HttpSmsSender(options.Sms, handler) : null;
    }
}
