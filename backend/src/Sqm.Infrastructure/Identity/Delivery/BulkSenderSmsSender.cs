using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Text.Encodings.Web;
using System.Text.Json;
using Sqm.Application.Identity;

namespace Sqm.Infrastructure.Identity.Delivery;

/// <summary>
/// Sends a text through MCI's Bulk Sender: an OAuth2 sign-in, then its Peer2Peer API (ADR-032).
/// </summary>
/// <remarks>
/// <para>
/// One sign-in serves every message until a minute before its token expires, and messages sent at the same
/// moment wait for the one sign-in rather than each making their own. A 401 from the API drops the token,
/// and the message is tried once more under a new one. The refresh token is not used: MCI's documents give
/// it half the access token's life (1,800 s against 3,600 s), so it has expired by the time the access token
/// needs replacing, and a new password grant is what is left.
/// </para>
/// <para>
/// The API answers 200 for a message it refused. The refusal is a number from 1 to 255 where the message's
/// id would be (documents API-001 and API-011, section 3), so the id is read, and a code becomes a failure
/// that says what it means. A failure never carries the text, which holds the code, or the password.
/// </para>
/// </remarks>
internal sealed class BulkSenderSmsSender : ISmsSender
{
    /// <summary>How long before its expiry a token is replaced, so none expires on its way.</summary>
    internal static readonly TimeSpan RenewBefore = TimeSpan.FromMinutes(1);

    private static readonly JsonWriterOptions Json = new()
    {
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    private readonly BulkSenderOptions _options;
    private readonly Uri _tokenUrl;
    private readonly Uri _sendUrl;
    private readonly TimeProvider _clock;
    private readonly HttpClient _client;
    private readonly SemaphoreSlim _signIn = new(1, 1);
    private Token? _token;

    public BulkSenderSmsSender(BulkSenderOptions options, HttpMessageHandler? handler = null, TimeProvider? clock = null)
    {
        _options = options;
        _tokenUrl = Address(options.TokenUrl, nameof(options.TokenUrl));
        _sendUrl = Address(options.SendUrl, nameof(options.SendUrl));
        _clock = clock ?? TimeProvider.System;

        // One client for the life of the process, so its connections are renewed every few minutes to follow
        // a change of address in DNS.
        _client = handler is null
            ? new HttpClient(new SocketsHttpHandler { PooledConnectionLifetime = TimeSpan.FromMinutes(5) })
            : new HttpClient(handler, disposeHandler: false);
        _client.Timeout = options.Timeout;
    }

    /// <summary>Whether either address is plain HTTP, which carries the password and every code in clear.</summary>
    public bool IsInClear =>
        _tokenUrl.Scheme == Uri.UriSchemeHttp || _sendUrl.Scheme == Uri.UriSchemeHttp;

    public async Task SendAsync(string destination, string text, CancellationToken ct)
    {
        var token = await TokenAsync(replacing: null, ct).ConfigureAwait(false);
        var body = MessageBody(destination, text);

        using (var first = await PostMessageAsync(token, body, ct).ConfigureAwait(false))
        {
            if (first.StatusCode != HttpStatusCode.Unauthorized)
            {
                await JudgeAsync(first, ct).ConfigureAwait(false);
                return;
            }
        }

        // A token the API no longer takes - revoked, or its server restarted: one new sign-in, one more try,
        // and no more than that.
        token = await TokenAsync(replacing: token, ct).ConfigureAwait(false);

        using var second = await PostMessageAsync(token, body, ct).ConfigureAwait(false);
        await JudgeAsync(second, ct).ConfigureAwait(false);
    }

    /// <inheritdoc cref="IDisposable.Dispose"/>
    public void Dispose()
    {
        _client.Dispose();
        _signIn.Dispose();
    }

    /// <summary>What an error code in place of a message's id means, as MCI's documents list them.</summary>
    internal static string Describe(int code) => code switch
    {
        9 => "more messages a second than the account's TPS; try again later",
        10 => "the short code is not valid",
        11 => "the destination number is not valid",
        16 => "the account is not active",
        18 => "the short code is not registered in Shahkar",
        20 => "the account has no TPS assigned",
        22 => "its queue is full; try again later",
        41 => "the account has no credit left",
        42 => "it failed to update the account's credit",
        65 => "the account may not use this short code",
        67 => "the account may not use this SMS class",
        70 => "the account may not use this data coding",
        98 => "the short code may not send at this hour (social hours)",
        104 => "a binary message that is not valid Base64",
        _ => "a code the documents do not list",
    };

    // ======================================================================= the sign-in

    /// <summary>The token to send under: the one held, or a new one.</summary>
    /// <param name="replacing">A token the API refused, which must not be handed out again.</param>
    /// <param name="ct">Cancels the wait and the sign-in.</param>
    private async Task<string> TokenAsync(string? replacing, CancellationToken ct)
    {
        await _signIn.WaitAsync(ct).ConfigureAwait(false);

        try
        {
            // Another message may have signed in while this one waited.
            if (_token is { } held && held.Value != replacing && _clock.GetUtcNow() < held.RenewAt)
            {
                return held.Value;
            }

            _token = null;
            _token = await SignInAsync(ct).ConfigureAwait(false);
            return _token.Value;
        }
        finally
        {
            _signIn.Release();
        }
    }

    private async Task<Token> SignInAsync(CancellationToken ct)
    {
        using var form = new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["grant_type"] = "password",
            ["client_id"] = _options.ClientId!,
            ["username"] = _options.Username!,
            ["password"] = _options.Password!,
        });

        using var response = await PostAsync(_tokenUrl, form, token: null, "sign in", ct).ConfigureAwait(false);
        using var answer = await ReadJsonAsync(response, ct).ConfigureAwait(false);

        if (!response.IsSuccessStatusCode)
        {
            // OAuth2's error field - invalid_grant, unauthorized_client - names the cause and holds no secret.
            var error = Text(answer, "error");
            var cause = error is null ? string.Empty : ", " + error;

            throw new ContactDeliveryException(
                $"MCI's Bulk Sender refused the sign-in ({(int)response.StatusCode}{cause}).");
        }

        if (Text(answer, "access_token") is not { } value)
        {
            throw new ContactDeliveryException("MCI's Bulk Sender's sign-in answered without a token.");
        }

        var lifetime = answer!.RootElement.TryGetProperty("expires_in", out var seconds)
            && seconds.ValueKind == JsonValueKind.Number
            && seconds.TryGetInt32(out var number) && number > 0
                ? TimeSpan.FromSeconds(number)
                : TimeSpan.Zero;

        // Kept until a minute before it expires; one that lives less than two minutes, for half its life; one
        // that says nothing of its life, for this message only.
        var keep = lifetime > 2 * RenewBefore ? lifetime - RenewBefore : lifetime / 2;

        return new Token(value, _clock.GetUtcNow() + keep);
    }

    // ======================================================================= the message

    /// <summary>One message, from the short code to the number, as the Peer2Peer API takes a list of them.</summary>
    private byte[] MessageBody(string destination, string text)
    {
        using var buffer = new MemoryStream();

        using (var json = new Utf8JsonWriter(buffer, Json))
        {
            json.WriteStartObject();
            json.WriteStartArray("smsMtDtoList");
            json.WriteStartObject();
            json.WriteString("source", _options.Source);
            // The stored +989123456789 without its plus: one of the forms the documents accept.
            json.WriteString("destination", destination.TrimStart('+'));
            // Plain text, which the Bulk Sender encodes: BINARY and its dcs, udh and protocol id are for
            // content this system never sends.
            json.WriteString("smsClass", "NORMAL");
            json.WriteString("message", text);
            json.WriteEndObject();
            json.WriteEndArray();
            json.WriteEndObject();
        }

        return buffer.ToArray();
    }

    private async Task<HttpResponseMessage> PostMessageAsync(string token, byte[] body, CancellationToken ct)
    {
        using var content = new ByteArrayContent(body);
        content.Headers.ContentType = new MediaTypeHeaderValue("application/json");

        return await PostAsync(_sendUrl, content, token, "send the message", ct).ConfigureAwait(false);
    }

    /// <summary>Turns the API's answer into a failure, unless it holds the message's id.</summary>
    private static async Task JudgeAsync(HttpResponseMessage response, CancellationToken ct)
    {
        if (!response.IsSuccessStatusCode)
        {
            throw new ContactDeliveryException((int)response.StatusCode switch
            {
                401 => "MCI's Bulk Sender refused a token it had just issued (401).",
                403 => "MCI's Bulk Sender forbade the message (403): the account may not use this API.",
                404 => "MCI's Bulk Sender answered 404: is SendUrl its Peer2Peer send address?",
                429 => "MCI's Bulk Sender refused the message: more messages a second than the account's TPS (429). "
                    + "Try again later.",
                var status => $"MCI's Bulk Sender answered {status}.",
            });
        }

        using var answer = await ReadJsonAsync(response, ct).ConfigureAwait(false);
        var id = FirstId(answer);

        if (string.IsNullOrWhiteSpace(id))
        {
            throw new ContactDeliveryException("MCI's Bulk Sender answered without the message's id.");
        }

        if (int.TryParse(id, NumberStyles.None, CultureInfo.InvariantCulture, out var code) && code is >= 1 and <= 255)
        {
            throw new ContactDeliveryException(
                $"MCI's Bulk Sender refused the message: {Describe(code)} (code {code}).");
        }
    }

    /// <summary>The id the answer gives the one message sent: the first of its list, by position.</summary>
    private static string? FirstId(JsonDocument? answer)
    {
        if (answer?.RootElement is not { ValueKind: JsonValueKind.Object } root
            || !root.TryGetProperty("smsIdList", out var ids)
            || ids.ValueKind != JsonValueKind.Array
            || ids.GetArrayLength() == 0)
        {
            return null;
        }

        var first = ids[0];

        return first.ValueKind switch
        {
            JsonValueKind.String => first.GetString(),
            JsonValueKind.Number => first.GetRawText(),
            _ => null,
        };
    }

    // ======================================================================= the wire

    private async Task<HttpResponseMessage> PostAsync(
        Uri address, HttpContent content, string? token, string step, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, address) { Content = content };

        if (token is not null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }

        try
        {
            return await _client.SendAsync(request, ct).ConfigureAwait(false);
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            throw new ContactDeliveryException(
                $"MCI's Bulk Sender could not be reached to {step} ({ex.GetType().Name}).", ex);
        }
    }

    /// <summary>The answer as JSON, or <see langword="null"/> when it is not JSON.</summary>
    private static async Task<JsonDocument?> ReadJsonAsync(HttpResponseMessage response, CancellationToken ct)
    {
        var bytes = await response.Content.ReadAsByteArrayAsync(ct).ConfigureAwait(false);

        try
        {
            return bytes.Length == 0 ? null : JsonDocument.Parse(bytes);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static string? Text(JsonDocument? answer, string property) =>
        answer?.RootElement is { ValueKind: JsonValueKind.Object } root
        && root.TryGetProperty(property, out var value)
        && value.ValueKind == JsonValueKind.String
        && !string.IsNullOrEmpty(value.GetString())
            ? value.GetString()
            : null;

    private static Uri Address(string? value, string setting) =>
        Uri.TryCreate(value, UriKind.Absolute, out var address)
        && (address.Scheme == Uri.UriSchemeHttps || address.Scheme == Uri.UriSchemeHttp)
            ? address
            : throw new InvalidOperationException(
                $"Auth:Delivery:BulkSender:{setting} must be an absolute http or https address.");

    private sealed record Token(string Value, DateTimeOffset RenewAt);
}
