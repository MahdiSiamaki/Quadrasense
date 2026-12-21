using System.Globalization;

namespace Sqm.Application.Identity;

/// <summary>The two ways a message reaches a person.</summary>
public enum ContactChannel
{
    /// <summary>A mail server.</summary>
    Email,

    /// <summary>An SMS gateway.</summary>
    Sms,
}

/// <summary>What is sent.</summary>
/// <param name="Subject">An e-mail's subject.</param>
/// <param name="Text">An e-mail's body, and a text message's when there is no brief.</param>
/// <param name="Brief">
/// The text message: one part, 160 basic characters or 70 Unicode characters, because every part is paid for and a code split in
/// two arrives in the wrong order on some phones.
/// </param>
public sealed record OutgoingMessage(string Subject, string Text, string? Brief = null)
{
    /// <summary>One-part fallback for a gateway whose configured alphabet cannot represent Persian.</summary>
    public string? LatinBrief { get; init; }
}

/// <summary>Sends a message to a contact.</summary>
/// <remarks>
/// The seam for a mail server and an SMS gateway, neither of which this system controls. A channel
/// with nothing configured says so through <see cref="IsAvailable"/>, and the sign-in page does not
/// offer it.
/// </remarks>
public interface IContactDelivery
{
    /// <summary>Whether this channel can send anything on this deployment.</summary>
    bool IsAvailable(ContactChannel channel);

    /// <summary>Sends one message.</summary>
    /// <exception cref="ContactDeliveryException">It could not be sent.</exception>
    Task SendAsync(
        ContactChannel channel, string destination, OutgoingMessage message, CancellationToken ct);
}

/// <summary>A message could not be sent. The message says why, for the log and never the client.</summary>
public sealed class ContactDeliveryException : Exception
{
    /// <summary>Creates the exception.</summary>
    public ContactDeliveryException() : base("The message could not be sent.")
    {
    }

    /// <summary>Creates the exception with a reason.</summary>
    public ContactDeliveryException(string message) : base(message)
    {
    }

    /// <summary>Creates the exception with a reason and its cause.</summary>
    public ContactDeliveryException(string message, Exception innerException)
        : base(message, innerException)
    {
    }
}

/// <summary>Something an account's owner should hear about, whoever did it.</summary>
public enum AccountNotice
{
    /// <summary>The password was changed through recovery.</summary>
    PasswordReset,

    /// <summary>Two-step sign-in was turned on.</summary>
    TwoStepOn,

    /// <summary>Two-step sign-in was turned off, by the owner or an administrator.</summary>
    TwoStepOff,
}

/// <summary>Account messages in the language saved by their recipient.</summary>
/// <remarks>
/// Short enough for one SMS part where a code is involved, because every part is paid for. A code
/// comes first in the text, so a phone's notification shows it.
/// </remarks>
public static class AccountMessages
{
    private const string Product = "Quadrasense";

    /// <summary>A code to reset a password.</summary>
    public static OutgoingMessage ResetCode(
        string code, string username, TimeSpan lifetime, bool persian = false) =>
        persian ? new OutgoingMessage(
            $"کد بازنشانی رمز عبور {Product}",
            $"{code} کد بازنشانی رمز عبور حساب \u2068{username}\u2069 در {Product} است. "
            + $"این کد تا {PersianMinutes(lifetime)} دقیقه اعتبار دارد. اگر درخواست نداده‌اید، "
            + "این پیام را نادیده بگیرید. رمز عبور شما تغییر نکرده است.",
            $"{code} کد بازنشانی رمز عبور {Product}، معتبر تا {PersianMinutes(lifetime)} دقیقه")
        {
            LatinBrief = ResetCode(code, username, lifetime).Brief,
        }
        : new OutgoingMessage(
            $"{Product} password reset code",
            $"{code} is your {Product} password reset code for {username}. "
            + $"It expires in {Minutes(lifetime)} minutes. If you did not ask for it, ignore this "
            + "message: your password has not changed.",
            $"{code} is your {Product} password reset code for {username}. "
            + $"It expires in {Minutes(lifetime)} minutes.");

    /// <summary>A code to prove a contact.</summary>
    public static OutgoingMessage VerifyCode(string code, TimeSpan lifetime, bool persian = false) =>
        persian ? new OutgoingMessage(
            $"کد تأیید {Product}",
            $"{code} کد تأیید {Product}، معتبر تا {PersianMinutes(lifetime)} دقیقه")
        {
            LatinBrief = VerifyCode(code, lifetime).Text,
        }
        : new OutgoingMessage(
            $"{Product} verification code",
            $"{code} is your {Product} verification code. It expires in {Minutes(lifetime)} minutes.");

    /// <summary>Tells the owner something happened to the account.</summary>
    public static OutgoingMessage Notice(AccountNotice notice, string username, bool persian = false) =>
        persian ? PersianNotice(notice, username) : notice switch
    {
        AccountNotice.PasswordReset => new(
            $"Your {Product} password was changed",
            $"The password of {Product} account {username} was just reset and every device was "
            + "signed out. If this was not you, contact your administrator now.",
            $"{Product}: the password of {username} was reset. Not you? Tell your administrator now."),
        AccountNotice.TwoStepOn => new(
            $"Two-step sign-in is on for your {Product} account",
            $"Two-step sign-in was turned on for {Product} account {username}. If this was not "
            + "you, contact your administrator now.",
            $"{Product}: two-step sign-in is on for {username}. Not you? Tell your administrator now."),
        AccountNotice.TwoStepOff => new(
            $"Two-step sign-in is off for your {Product} account",
            $"Two-step sign-in was turned off for {Product} account {username}. If this was not "
            + "you, contact your administrator now.",
            $"{Product}: two-step sign-in is off for {username}. Not you? Tell your administrator now."),
        _ => throw new ArgumentOutOfRangeException(nameof(notice), notice, null),
    };

    private static OutgoingMessage PersianNotice(AccountNotice notice, string username)
    {
        var subject = notice switch
        {
            AccountNotice.PasswordReset => "رمز عبور بازنشانی شد",
            AccountNotice.TwoStepOn => "ورود دومرحله‌ای فعال شد",
            AccountNotice.TwoStepOff => "ورود دومرحله‌ای قطع شد",
            _ => throw new ArgumentOutOfRangeException(nameof(notice), notice, null),
        };
        var sessions = notice == AccountNotice.PasswordReset ? " همهٔ نشست‌ها پایان یافتند." : "";
        return new OutgoingMessage(
            $"{Product} — {subject}",
            $"حساب \u2068{username}\u2069 در {Product} — {subject}.{sessions} "
            + "اگر شما این کار را انجام نداده‌اید، فوراً به مدیر سامانه اطلاع دهید.",
            $"{Product}، {subject}. کار شما نبود؟ به مدیر بگویید.")
        {
            LatinBrief = Notice(notice, username).Brief,
        };
    }

    public static OutgoingMessage ContactChanged(bool persian)
    {
        const string Brief = "Your Quadrasense contact changed. If this was not you, contact your administrator immediately.";
        return persian
            ? new OutgoingMessage("تغییر اطلاعات تماس حساب",
                "اطلاعات تماس حساب شما در کوادراسنس تغییر کرد. اگر این تغییر را شما انجام نداده‌اید، فوراً با مدیر سامانه تماس بگیرید.",
                "اطلاعات تماس حساب تغییر کرد. اگر کار شما نبود به مدیر خبر دهید.")
                { LatinBrief = Brief }
            : new OutgoingMessage("Account contact changed", Brief, Brief);
    }

    private static string PersianMinutes(TimeSpan lifetime) =>
        new(Minutes(lifetime).Select(c => char.IsAsciiDigit(c) ? (char)('۰' + c - '0') : c).ToArray());

    private static string Minutes(TimeSpan lifetime) =>
        ((int)Math.Ceiling(lifetime.TotalMinutes)).ToString(CultureInfo.InvariantCulture);
}

/// <summary>Numbers as people write them, and the one form they are stored in.</summary>
/// <remarks>
/// The same number reaches this system as <c>0912 345 6789</c>, <c>+98 912 345 6789</c>,
/// <c>00989123456789</c> or with Persian digits from a phone's keyboard. A proved number has to be
/// found again from whichever of those the person types, so each becomes <c>+989123456789</c>.
/// </remarks>
public static class PhoneNumber
{
    private const int MinimumDigits = 8;
    private const int MaximumDigits = 15;

    /// <summary>The international form, or <see langword="null"/> if this is not a phone number.</summary>
    public static string? Normalise(string? raw, string defaultCountryCode)
    {
        ArgumentNullException.ThrowIfNull(defaultCountryCode);

        if (string.IsNullOrWhiteSpace(raw))
        {
            return null;
        }

        var text = Digits.ToAscii(raw).Trim();
        var international = text.StartsWith('+');

        if (text.Any(c => !char.IsAsciiDigit(c) && !"+ -().".Contains(c, StringComparison.Ordinal)))
        {
            return null;
        }

        var digits = new string([.. text.Where(char.IsAsciiDigit)]);

        if (!international && digits.StartsWith("00", StringComparison.Ordinal))
        {
            digits = digits[2..];
        }
        else if (!international && digits.StartsWith('0'))
        {
            digits = defaultCountryCode + digits[1..];
        }
        else if (!international && !digits.StartsWith(defaultCountryCode, StringComparison.Ordinal))
        {
            digits = defaultCountryCode + digits;
        }

        return digits.Length is < MinimumDigits or > MaximumDigits ? null : "+" + digits;
    }
}

/// <summary>Digits from any script, as ASCII.</summary>
public static class Digits
{
    /// <summary>
    /// Turns Persian, Arabic and other decimal digits into 0-9 and leaves everything else alone.
    /// </summary>
    /// <remarks>
    /// Whatever the interface language, a code typed in Persian
    /// digits is the right code, and refusing it would spend one of its five attempts.
    /// </remarks>
    public static string ToAscii(string text)
    {
        ArgumentNullException.ThrowIfNull(text);

        return string.Create(text.Length, text, static (span, source) =>
        {
            for (var i = 0; i < source.Length; i++)
            {
                var c = source[i];
                span[i] = char.IsDigit(c) && !char.IsAsciiDigit(c)
                    ? (char)('0' + (int)char.GetNumericValue(c))
                    : c;
            }
        });
    }
}
