using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Sqm.Application.Identity;
using Sqm.Infrastructure.Identity.Delivery;

namespace Sqm.Integration.Tests;

/// <summary>
/// Texts through MCI's Bulk Sender (ADR-032), against both of its endpoints played by the test: the OAuth2
/// sign-in, and the Peer2Peer API with the answers its documents list. Needs no database and no network.
/// </summary>
public sealed class BulkSenderTests
{
    private const string TokenUrl = "https://auth.bulk.test/token";
    private const string SendUrl = "https://bulk.test/send";
    private const string Password = "pa55-Word!";
    private const string Code = "123456";
    private const string Text = Code + " is your Quadrasense verification code. It expires in 10 minutes.";

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static BulkSenderOptions Options(string tokenUrl = TokenUrl, string sendUrl = SendUrl) => new()
    {
        TokenUrl = tokenUrl,
        SendUrl = sendUrl,
        ClientId = "the-client",
        Username = "pi-account",
        Password = Password,
        Source = "981234",
        Timeout = TimeSpan.FromSeconds(5),
    };

    private static BulkSenderSmsSender Sender(FakeBulkSender api, TimeProvider? clock = null) => new(Options(), api, clock);

    // ======================================================================= what is sent

    [Fact]
    public async Task It_signs_in_with_the_password_grant_of_the_configured_account()
    {
        using var api = new FakeBulkSender();
        using var sender = Sender(api);

        await sender.SendAsync("+989121234567", Text, Ct);

        var signIn = Assert.Single(api.SignIns);
        Assert.Equal(TokenUrl, signIn.Url);
        Assert.Equal("application/x-www-form-urlencoded", signIn.ContentType);
        Assert.Equal("password", signIn.Fields["grant_type"]);
        Assert.Equal("the-client", signIn.Fields["client_id"]);
        Assert.Equal("pi-account", signIn.Fields["username"]);
        Assert.Equal(Password, signIn.Fields["password"]);
    }

    [Fact]
    public async Task It_sends_one_message_from_the_short_code_to_the_number_under_the_token()
    {
        using var api = new FakeBulkSender();
        using var sender = Sender(api);

        await sender.SendAsync("+989121234567", Text, Ct);

        var message = Assert.Single(api.Messages);
        Assert.Equal(SendUrl, message.Url);
        Assert.Equal("Bearer token-1", message.Authorization);
        Assert.Equal("application/json", message.ContentType);

        using var body = JsonDocument.Parse(message.Body);
        var item = Assert.Single(body.RootElement.GetProperty("smsMtDtoList").EnumerateArray());
        Assert.Equal("981234", item.GetProperty("source").GetString());
        Assert.Equal("989121234567", item.GetProperty("destination").GetString());
        Assert.Equal("NORMAL", item.GetProperty("smsClass").GetString());
        Assert.Equal(Text, item.GetProperty("message").GetString());

        // Nothing of the BINARY class: no dcs, udh flag or protocol id.
        Assert.Equal(4, item.EnumerateObject().Count());
    }

    // ======================================================================= what comes back

    [Theory]
    [InlineData("""{"smsIdList":["a1277269985vfsvv563033602"]}""")]
    [InlineData("""{"smsIdList":["256"]}""")]
    [InlineData("""{"smsIdList":[123456789]}""")]
    public async Task An_id_in_the_answer_is_a_message_accepted(string answer)
    {
        using var api = new FakeBulkSender { SendAnswer = _ => (HttpStatusCode.OK, answer) };
        using var sender = Sender(api);

        await sender.SendAsync("+989121234567", Text, Ct);

        Assert.Single(api.Messages);
    }

    [Theory]
    [InlineData("""{"smsIdList":["11"]}""", 11, "the destination number is not valid")]
    [InlineData("""{"smsIdList":[11]}""", 11, "the destination number is not valid")]
    [InlineData("""{"smsIdList":["98"]}""", 98, "social hours")]
    [InlineData("""{"smsIdList":["41"]}""", 41, "no credit left")]
    [InlineData("""{"smsIdList":["22"]}""", 22, "try again later")]
    [InlineData("""{"smsIdList":["1"]}""", 1, "a code the documents do not list")]
    [InlineData("""{"smsIdList":["255"]}""", 255, "a code the documents do not list")]
    public async Task A_code_where_the_id_should_be_is_a_refusal_that_says_what_it_means(
        string answer, int code, string meaning)
    {
        using var api = new FakeBulkSender { SendAnswer = _ => (HttpStatusCode.OK, answer) };
        using var sender = Sender(api);

        var failure = await Assert.ThrowsAsync<ContactDeliveryException>(() =>
            sender.SendAsync("+989121234567", Text, Ct));

        Assert.Contains($"(code {code})", failure.Message, StringComparison.Ordinal);
        Assert.Contains(meaning, failure.Message, StringComparison.Ordinal);
        Assert.DoesNotContain(Code, failure.Message, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("")]
    [InlineData("not json")]
    [InlineData("{}")]
    [InlineData("""{"smsIdList":[]}""")]
    [InlineData("""{"smsIdList":[""]}""")]
    [InlineData("""{"smsIdList":[null]}""")]
    [InlineData("""["a1277269985vfsvv563033602"]""")]
    public async Task An_answer_without_an_id_is_a_failure(string answer)
    {
        using var api = new FakeBulkSender { SendAnswer = _ => (HttpStatusCode.OK, answer) };
        using var sender = Sender(api);

        await Assert.ThrowsAsync<ContactDeliveryException>(() => sender.SendAsync("+989121234567", Text, Ct));
    }

    [Theory]
    [InlineData(HttpStatusCode.Forbidden, "403")]
    [InlineData(HttpStatusCode.NotFound, "404")]
    [InlineData(HttpStatusCode.TooManyRequests, "429")]
    [InlineData(HttpStatusCode.InternalServerError, "500")]
    public async Task A_refusing_status_is_a_failure_that_names_it(HttpStatusCode status, string named)
    {
        using var api = new FakeBulkSender { SendAnswer = _ => (status, string.Empty) };
        using var sender = Sender(api);

        var failure = await Assert.ThrowsAsync<ContactDeliveryException>(() =>
            sender.SendAsync("+989121234567", Text, Ct));

        Assert.Contains(named, failure.Message, StringComparison.Ordinal);
    }

    // ======================================================================= the token

    [Fact]
    public async Task One_sign_in_serves_every_message_until_a_minute_before_its_token_expires()
    {
        var clock = new MovableClock();
        using var api = new FakeBulkSender();
        using var sender = Sender(api, clock);

        // The documents' sample token lives 3,600 seconds.
        await sender.SendAsync("+989121234567", Text, Ct);
        await sender.SendAsync("+989121234568", Text, Ct);
        clock.Advance(TimeSpan.FromSeconds(3600 - 61));
        await sender.SendAsync("+989121234569", Text, Ct);

        Assert.Single(api.SignIns);

        clock.Advance(TimeSpan.FromSeconds(2));
        await sender.SendAsync("+989121234567", Text, Ct);

        Assert.Equal(2, api.SignIns.Count);
        Assert.Equal(
            new[] { "Bearer token-1", "Bearer token-1", "Bearer token-1", "Bearer token-2" },
            api.Messages.Select(m => m.Authorization));
    }

    [Fact]
    public async Task A_token_that_says_nothing_of_its_life_serves_one_message()
    {
        using var api = new FakeBulkSender
        {
            TokenAnswer = n => (HttpStatusCode.OK, $$"""{"access_token":"token-{{n}}"}"""),
        };
        using var sender = Sender(api);

        await sender.SendAsync("+989121234567", Text, Ct);
        await sender.SendAsync("+989121234568", Text, Ct);

        Assert.Equal(2, api.SignIns.Count);
    }

    [Fact]
    public async Task A_token_the_api_no_longer_takes_is_replaced_and_the_message_tried_once_more()
    {
        using var api = new FakeBulkSender
        {
            SendAnswer = n => n == 1 ? (HttpStatusCode.Unauthorized, string.Empty) : (HttpStatusCode.OK, FakeBulkSender.Accepted),
        };
        using var sender = Sender(api);

        await sender.SendAsync("+989121234567", Text, Ct);

        Assert.Equal(2, api.SignIns.Count);
        Assert.Equal(new[] { "Bearer token-1", "Bearer token-2" }, api.Messages.Select(m => m.Authorization));
    }

    [Fact]
    public async Task A_new_token_refused_too_is_a_failure_and_not_a_loop()
    {
        using var api = new FakeBulkSender { SendAnswer = _ => (HttpStatusCode.Unauthorized, string.Empty) };
        using var sender = Sender(api);

        var failure = await Assert.ThrowsAsync<ContactDeliveryException>(() =>
            sender.SendAsync("+989121234567", Text, Ct));

        Assert.Contains("401", failure.Message, StringComparison.Ordinal);
        Assert.Equal(2, api.SignIns.Count);
        Assert.Equal(2, api.Messages.Count);
    }

    [Fact]
    public async Task Messages_sent_at_the_same_moment_wait_for_one_sign_in()
    {
        var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        using var api = new FakeBulkSender { SignInGate = gate.Task };
        using var sender = Sender(api);

        var sends = Enumerable.Range(0, 5)
            .Select(i => sender.SendAsync($"+98912123456{i}", Text, Ct))
            .ToArray();

        // Long enough for every one of them to reach the sign-in, were each to make its own.
        await Task.Delay(TimeSpan.FromMilliseconds(300), Ct);
        gate.SetResult();
        await Task.WhenAll(sends);

        Assert.Single(api.SignIns);
        Assert.Equal(5, api.Messages.Count);
    }

    [Fact]
    public async Task A_refused_sign_in_names_the_oauth_error_and_never_the_password()
    {
        using var api = new FakeBulkSender
        {
            TokenAnswer = _ => (HttpStatusCode.Unauthorized,
                """{"error":"invalid_grant","error_description":"Invalid user credentials"}"""),
        };
        using var sender = Sender(api);

        var failure = await Assert.ThrowsAsync<ContactDeliveryException>(() =>
            sender.SendAsync("+989121234567", Text, Ct));

        Assert.Contains("401", failure.Message, StringComparison.Ordinal);
        Assert.Contains("invalid_grant", failure.Message, StringComparison.Ordinal);
        Assert.DoesNotContain(Password, failure.Message, StringComparison.Ordinal);
        Assert.Empty(api.Messages);
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("""{"access_token":""}""")]
    [InlineData("not json")]
    public async Task A_sign_in_that_answers_without_a_token_is_a_failure(string answer)
    {
        using var api = new FakeBulkSender { TokenAnswer = _ => (HttpStatusCode.OK, answer) };
        using var sender = Sender(api);

        await Assert.ThrowsAsync<ContactDeliveryException>(() => sender.SendAsync("+989121234567", Text, Ct));
        Assert.Empty(api.Messages);
    }

    [Fact]
    public async Task A_failure_carries_neither_the_text_nor_the_password_nor_an_address()
    {
        using var api = new FakeBulkSender { Unreachable = true };
        using var sender = Sender(api);

        var failure = await Assert.ThrowsAsync<ContactDeliveryException>(() =>
            sender.SendAsync("+989121234567", Text, Ct));

        Assert.DoesNotContain("bulk.test", failure.Message, StringComparison.Ordinal);
        Assert.DoesNotContain(Code, failure.Message, StringComparison.Ordinal);
        Assert.DoesNotContain(Password, failure.Message, StringComparison.Ordinal);
    }

    // ======================================================================= which channel, and its settings

    [Fact]
    public async Task The_Bulk_Sender_is_used_before_SMPP_and_an_HTTP_gateway()
    {
        using var api = new FakeBulkSender();
        using var delivery = new ContactDelivery(
            new DeliveryOptions
            {
                BulkSender = Options(),
                Smpp = new SmppGatewayOptions
                {
                    Host = "127.0.0.1", Port = 9, SystemId = "quadra", SourceAddress = "3000",
                    Timeout = TimeSpan.FromSeconds(1),
                },
                Sms = new SmsGatewayOptions { Url = "https://gateway.test/send" },
            },
            isDevelopment: false,
            NullLogger<ContactDelivery>.Instance,
            api);

        await delivery.SendAsync(
            ContactChannel.Sms, "+989121234567", new OutgoingMessage("subject", "a long body", Text), Ct);

        // The brief went, through the Bulk Sender; nothing went to the HTTP gateway, and SMPP's address refuses.
        var message = Assert.Single(api.Messages);
        Assert.Contains(Text, message.Body, StringComparison.Ordinal);
        Assert.Empty(api.Others);
    }

    [Fact]
    public void A_Bulk_Sender_with_a_setting_left_empty_is_off_and_the_log_says_which()
    {
        var logs = new CapturingLogger();
        using var delivery = new ContactDelivery(
            new DeliveryOptions
            {
                BulkSender = new BulkSenderOptions
                {
                    TokenUrl = TokenUrl, SendUrl = SendUrl, ClientId = "the-client", Username = "pi-account",
                    Password = "   ", Source = "981234",
                },
            },
            isDevelopment: false,
            logs);

        Assert.False(delivery.IsAvailable(ContactChannel.Sms));

        var line = Assert.Single(logs.Lines);
        Assert.Contains("Password", line, StringComparison.Ordinal);
        Assert.DoesNotContain("pi-account", line, StringComparison.Ordinal);
        Assert.DoesNotContain("bulk.test", line, StringComparison.Ordinal);
    }

    [Fact]
    public void A_deployment_that_sets_nothing_hears_nothing_of_the_Bulk_Sender()
    {
        var logs = new CapturingLogger();
        using var delivery = new ContactDelivery(new DeliveryOptions(), isDevelopment: false, logs);

        Assert.Empty(logs.Lines);
    }

    [Theory]
    [InlineData("http://auth.bulk.test/token", "https://bulk.test/send", true)]
    [InlineData("https://auth.bulk.test/token", "http://bulk.test/send", true)]
    [InlineData("https://auth.bulk.test/token", "https://bulk.test/send", false)]
    public void Plain_http_is_said_in_the_log_at_the_start(string tokenUrl, string sendUrl, bool said)
    {
        var logs = new CapturingLogger();
        using var delivery = new ContactDelivery(
            new DeliveryOptions { BulkSender = Options(tokenUrl, sendUrl) }, isDevelopment: false, logs);

        Assert.True(delivery.IsAvailable(ContactChannel.Sms));
        Assert.Equal(said, logs.Lines.Any(line => line.Contains("plain HTTP", StringComparison.Ordinal)));
    }

    [Theory]
    [InlineData("not an address")]
    [InlineData("ftp://bulk.test/send")]
    [InlineData("/send")]
    public void An_address_that_is_not_http_stops_the_start(string address) =>
        Assert.Throws<InvalidOperationException>(() => new ContactDelivery(
            new DeliveryOptions { BulkSender = Options(sendUrl: address) },
            isDevelopment: false,
            NullLogger<ContactDelivery>.Instance));

    // =======================================================================

    private sealed record SignIn(string Url, string? ContentType, Dictionary<string, string> Fields);

    private sealed record Sent(string Url, string? Authorization, string? ContentType, string Body);

    /// <summary>Both endpoints of the Bulk Sender, answering as its documents say, and remembering what came.</summary>
    private sealed class FakeBulkSender : HttpMessageHandler
    {
        public const string Accepted = """{"smsIdList":["a1277269985vfsvv563033602"]}""";

        private readonly Lock _lock = new();
        private readonly List<SignIn> _signIns = [];
        private readonly List<Sent> _messages = [];
        private readonly List<string> _others = [];

        /// <summary>The answer to the n-th sign-in: by default the documents' sample, a token of 3,600 seconds.</summary>
        public Func<int, (HttpStatusCode Status, string Body)> TokenAnswer { get; init; } = n => (HttpStatusCode.OK,
            $$"""{"access_token":"token-{{n}}","expires_in":3600,"refresh_expires_in":1800,"refresh_token":"refresh-{{n}}","token_type":"bearer","not-before-policy":0,"scope":"email profile"}""");

        /// <summary>The answer to the n-th message: by default an id, as for a message accepted.</summary>
        public Func<int, (HttpStatusCode Status, string Body)> SendAnswer { get; init; } = _ => (HttpStatusCode.OK, Accepted);

        /// <summary>Held sign-ins wait for this before they are answered.</summary>
        public Task? SignInGate { get; init; }

        public bool Unreachable { get; init; }

        public IReadOnlyList<SignIn> SignIns
        {
            get
            {
                lock (_lock)
                {
                    return [.. _signIns];
                }
            }
        }

        public IReadOnlyList<Sent> Messages
        {
            get
            {
                lock (_lock)
                {
                    return [.. _messages];
                }
            }
        }

        public IReadOnlyList<string> Others
        {
            get
            {
                lock (_lock)
                {
                    return [.. _others];
                }
            }
        }

        protected override async Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request, CancellationToken cancellationToken)
        {
            if (Unreachable)
            {
                throw new HttpRequestException($"No route to {request.RequestUri}", new SocketException());
            }

            var url = request.RequestUri!.AbsoluteUri;
            var body = request.Content is null
                ? string.Empty
                : await request.Content.ReadAsStringAsync(cancellationToken);
            var contentType = request.Content?.Headers.ContentType?.MediaType;
            int number;

            if (url == TokenUrl)
            {
                lock (_lock)
                {
                    _signIns.Add(new SignIn(url, contentType, Form(body)));
                    number = _signIns.Count;
                }

                if (SignInGate is not null)
                {
                    await SignInGate.WaitAsync(cancellationToken);
                }

                return Answer(TokenAnswer(number));
            }

            if (url == SendUrl)
            {
                lock (_lock)
                {
                    _messages.Add(new Sent(url, request.Headers.Authorization?.ToString(), contentType, body));
                    number = _messages.Count;
                }

                return Answer(SendAnswer(number));
            }

            lock (_lock)
            {
                _others.Add(url);
            }

            return new HttpResponseMessage(HttpStatusCode.NotFound);
        }

        private static HttpResponseMessage Answer((HttpStatusCode Status, string Body) answer) =>
            new(answer.Status) { Content = new StringContent(answer.Body, Encoding.UTF8, "application/json") };

        private static Dictionary<string, string> Form(string body) =>
            body.Split('&', StringSplitOptions.RemoveEmptyEntries)
                .Select(pair => pair.Split('=', 2))
                .ToDictionary(
                    pair => Uri.UnescapeDataString(pair[0].Replace('+', ' ')),
                    pair => Uri.UnescapeDataString(pair[1].Replace('+', ' ')),
                    StringComparer.Ordinal);
    }

    private sealed class CapturingLogger : ILogger<ContactDelivery>
    {
        private readonly List<string> _lines = [];

        public IReadOnlyList<string> Lines => _lines;

        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel, EventId eventId, TState state, Exception? exception,
            Func<TState, Exception?, string> formatter) => _lines.Add(formatter(state, exception));
    }
}
