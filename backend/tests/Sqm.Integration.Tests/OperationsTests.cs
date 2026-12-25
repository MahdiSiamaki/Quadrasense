using System.Runtime.CompilerServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Npgsql;
using Sqm.Api.Operations;
using Sqm.Application.Audit;
using Sqm.Application.Identity;
using Sqm.Application.Operations;
using Sqm.Infrastructure.DataImport;
using Sqm.Infrastructure.Identity;
using Sqm.Infrastructure.Operations;

namespace Sqm.Integration.Tests;

/// <summary>
/// The system watching itself (ADR-029): notices raised once per event and sent to administrators through
/// proved contacts, a restore authorised only by a current authenticator code, and the metrics.
/// </summary>
[Collection("SecurityNotices")]
public sealed class OperationsTests
    : IClassFixture<IdentityFixture>, IClassFixture<WebApplicationFactory<Program>>, IAsyncLifetime
{
    private const string Password = "Vx9-quiet-owl-lantern";

    private static string OwnerConnection =>
        Environment.GetEnvironmentVariable("SQM_TEST_POSTGRES")
        ?? "Host=localhost;Port=15432;Database=sqm;Username=sqm;Password=sqm_dev";

    private readonly IdentityFixture _fixture;
    private readonly WebApplicationFactory<Program> _factory;
    private readonly List<long> _users = [];
    private readonly List<string> _notices = [];

    public OperationsTests(IdentityFixture fixture, WebApplicationFactory<Program> factory)
    {
        _fixture = fixture;
        _factory = factory;
    }

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static IOptions<PostgresOptions> AppPostgres => Options.Create(
        new PostgresOptions { ConnectionString = IdentityFixture.ConnectionString });

    public ValueTask InitializeAsync() => ValueTask.CompletedTask;

    public async ValueTask DisposeAsync()
    {
        foreach (var key in _notices)
        {
            await _fixture.ExecuteAsync("DELETE FROM auth.security_notice WHERE dedupe_key = @key", ("key", key));
        }

        foreach (var id in _users)
        {
            await _fixture.DeleteUserAsync(id);
        }
    }

    private void SkipWithoutDatabase()
    {
        if (!_fixture.IsAvailable)
        {
            Assert.Skip(_fixture.UnavailableReason ?? "no database");
        }
    }

    private PostgresSecurityNoticeStore Notices() => new(_fixture.DataSource, AppPostgres);

    private static NoticeRules Rules(
        int failedSignIns = 1_000_000, TimeSpan? overdueAfter = null, bool exportEnabled = false,
        DateTimeOffset? certificateEndsAt = null) =>
        new(failedSignIns, TimeSpan.FromMinutes(10), overdueAfter ?? TimeSpan.FromDays(3650),
            exportEnabled, TimeSpan.FromMinutes(15), CertificateEndsAt: certificateEndsAt);

    private async Task<long> NoticeCountAsync(string dedupeKey) =>
        await _fixture.ScalarAsync<long>(
            "SELECT count(*) FROM auth.security_notice WHERE dedupe_key = @key", ("key", dedupeKey));

    private async Task<(long Id, string Username)> CreateAsync(string? email = null, params string[] roles)
    {
        var username = IdentityFixture.UniqueUsername("ops");
        var id = await _fixture.Users.CreateAsync(
            new NewUser(username, "Test Person", email, null, null, roles, MustChangePassword: false),
            Password, "tests", IdentityFixture.Context, Ct);
        _users.Add(id);

        if (email is not null)
        {
            await _fixture.ExecuteAsync(
                "UPDATE auth.user_account SET email_verified_at = now() WHERE id = @id", ("id", id));
        }

        return (id, username);
    }

    private static async Task OwnerAsync(string sql, params (string Name, object Value)[] parameters)
    {
        await using var connection = new NpgsqlConnection(OwnerConnection);
        await connection.OpenAsync(Ct);
        await using var command = new NpgsqlCommand(sql, connection);
        foreach (var (name, value) in parameters)
        {
            command.Parameters.AddWithValue(name, value);
        }

        await command.ExecuteNonQueryAsync(Ct);
    }

    // ======================================================================= notices raised

    [Fact]
    public async Task A_locked_account_raises_one_notice_however_often_it_is_seen()
    {
        SkipWithoutDatabase();
        var (id, username) = await CreateAsync();
        await _fixture.ExecuteAsync(
            "UPDATE auth.user_account SET locked_until = date_trunc('minute', now()) + interval '30 minutes' WHERE id = @id",
            ("id", id));
        var key = await _fixture.ScalarAsync<string>(
            "SELECT 'account_locked:' || id || ':' || to_char(locked_until AT TIME ZONE 'UTC', 'YYYYMMDDHH24MI') "
            + "FROM auth.user_account WHERE id = @id", ("id", id));
        _notices.Add(key!);

        await Notices().RaiseDueAsync(Rules(), Ct);
        await Notices().RaiseDueAsync(Rules(), Ct);

        Assert.Equal(1, await NoticeCountAsync(key!));
        var body = await _fixture.ScalarAsync<string>(
            "SELECT body FROM auth.security_notice WHERE dedupe_key = @key", ("key", key!));
        Assert.Contains(username, body, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Failed_sign_ins_past_the_threshold_raise_a_notice_for_the_window()
    {
        SkipWithoutDatabase();
        await _fixture.Audit.WriteAsync(new AuditEntry(
            ActorName: "test.nobody", Action: "auth.login", Category: AuditCategory.Authentication,
            Outcome: AuditOutcome.Failure, Ip: "10.9.8.7"), Ct);

        var key = await _fixture.ScalarAsync<string>(
            "SELECT 'sign_in_failures:' || floor(extract(epoch FROM now()) / 600)::bigint");
        _notices.Add(key!);

        await Notices().RaiseDueAsync(Rules(failedSignIns: 1), Ct);

        Assert.Equal(1, await NoticeCountAsync(key!));
    }

    [Fact]
    public async Task Below_the_threshold_nothing_is_raised()
    {
        SkipWithoutDatabase();

        // Any round raises the window's notice when the threshold is passed, so another test's round may
        // have raised it already: this test owns the window by clearing it first.
        const string recent = "kind = 'sign_in_failures' AND raised_at > now() - interval '30 minutes'";
        await _fixture.ExecuteAsync($"DELETE FROM auth.security_notice WHERE {recent}");

        await Notices().RaiseDueAsync(Rules(failedSignIns: 1_000_000), Ct);

        Assert.Equal(0, await _fixture.ScalarAsync<long>($"SELECT count(*) FROM auth.security_notice WHERE {recent}"));
    }

    [Fact]
    public async Task No_good_backup_for_too_long_is_overdue_even_when_the_job_never_ran()
    {
        SkipWithoutDatabase();
        var key = await _fixture.ScalarAsync<string>(
            "SELECT 'backup_overdue:' || to_char(now() AT TIME ZONE 'UTC', 'YYYYMMDD')");
        _notices.Add(key!);

        await Notices().RaiseDueAsync(Rules(overdueAfter: TimeSpan.Zero), Ct);

        Assert.Equal(1, await NoticeCountAsync(key!));
    }

    [Fact]
    public async Task A_failed_backup_raises_a_notice_with_its_reason()
    {
        SkipWithoutDatabase();
        var marker = "test failure " + Guid.NewGuid().ToString("N");
        await OwnerAsync(
            "INSERT INTO ops.backup_run (status, finished_at, error) VALUES ('failed', now(), @marker)",
            ("marker", marker));
        var runId = await _fixture.ScalarAsync<long>("SELECT id FROM ops.backup_run WHERE error = @m", ("m", marker));
        _notices.Add($"backup_failed:{runId}");

        try
        {
            await Notices().RaiseDueAsync(Rules(), Ct);

            var body = await _fixture.ScalarAsync<string>(
                "SELECT body FROM auth.security_notice WHERE dedupe_key = @key", ("key", $"backup_failed:{runId}"));
            Assert.Contains(marker, body, StringComparison.Ordinal);
        }
        finally
        {
            await OwnerAsync("DELETE FROM ops.backup_run WHERE id = @id", ("id", runId));
        }
    }

    [Fact]
    public async Task A_broken_audit_chain_raises_a_notice_naming_where_it_fails()
    {
        SkipWithoutDatabase();
        const long seq = 987_654_321;
        _notices.Add($"audit_chain_broken:{seq}");

        await OwnerAsync(
            "INSERT INTO audit.chain_check (status, sealed, unsealed, unverifiable, first_broken_seq, problem) "
            + "VALUES ('broken', 1, 0, 0, @seq, 'test: seal changed')", ("seq", seq));

        try
        {
            await Notices().RaiseDueAsync(Rules(), Ct);
            Assert.Equal(1, await NoticeCountAsync($"audit_chain_broken:{seq}"));
        }
        finally
        {
            // The owner removes the test's check, so the latest one is again what the chain really is.
            await OwnerAsync("DELETE FROM audit.chain_check WHERE first_broken_seq = @seq", ("seq", seq));
        }
    }

    [Fact]
    public async Task The_siem_unreachable_past_the_alert_time_raises_a_notice_only_when_it_is_configured()
    {
        SkipWithoutDatabase();
        await _fixture.ExecuteAsync(
            "UPDATE audit.export_cursor SET failing_since = date_trunc('second', now()) - interval '1 hour', "
            + "last_error = 'test: refused' WHERE name = 'siem'");
        var key = await _fixture.ScalarAsync<string>(
            "SELECT 'audit_export_down:' || floor(extract(epoch FROM failing_since))::bigint FROM audit.export_cursor WHERE name = 'siem'");
        _notices.Add(key!);

        try
        {
            await Notices().RaiseDueAsync(Rules(exportEnabled: false), Ct);
            Assert.Equal(0, await NoticeCountAsync(key!));

            await Notices().RaiseDueAsync(Rules(exportEnabled: true), Ct);
            Assert.Equal(1, await NoticeCountAsync(key!));
        }
        finally
        {
            await _fixture.ExecuteAsync(
                "UPDATE audit.export_cursor SET failing_since = NULL, last_error = NULL WHERE name = 'siem'");
        }
    }

    [Theory]
    [InlineData(40, null, null)]
    [InlineData(20, "soon", "expires soon")]
    [InlineData(3, "week", "expires soon")]
    [InlineData(-1, "ended", "has expired")]
    public async Task The_web_certificate_raises_a_notice_a_month_before_its_end_in_its_last_week_and_after_it(
        int days, string? stage, string? subject)
    {
        SkipWithoutDatabase();

        // A second of its own for every case, so no two of them share a key.
        var ends = DateTimeOffset.FromUnixTimeSeconds(DateTimeOffset.UtcNow.ToUnixTimeSeconds())
            .AddDays(days).AddSeconds(-Random.Shared.Next(1, 40_000));
        var key = $"web_certificate_expiring:{ends.ToUnixTimeSeconds()}:";
        foreach (var each in new[] { "soon", "week", "ended" })
        {
            _notices.Add(key + each);
        }

        await Notices().RaiseDueAsync(Rules(certificateEndsAt: ends), Ct);
        await Notices().RaiseDueAsync(Rules(certificateEndsAt: ends), Ct);

        var raised = await _fixture.ScalarAsync<string?>(
            "SELECT string_agg(split_part(dedupe_key, ':', 3) || '|' || subject || '|' || body, '\n') "
            + "FROM auth.security_notice WHERE dedupe_key LIKE @key", ("key", key + "%"));

        if (stage is null)
        {
            Assert.Null(raised);
            return;
        }

        Assert.StartsWith($"{stage}|The web certificate {subject}|", raised, StringComparison.Ordinal);
        Assert.Contains(ends.UtcDateTime.ToString("yyyy-MM-dd HH:mm", System.Globalization.CultureInfo.InvariantCulture),
            raised, StringComparison.Ordinal);
        Assert.DoesNotContain("\n", raised, StringComparison.Ordinal);
    }

    // ======================================================================= notices sent

    private SecurityNoticeService Service(IContactDelivery delivery, NoticeRules? rules = null)
    {
        var r = rules ?? Rules();
        return new SecurityNoticeService(
            Notices(), delivery,
            Options.Create(new SecurityNoticeOptions
            {
                FailedSignIns = r.FailedSignIns, FailedSignInWindow = r.FailedSignInWindow,
                BackupOverdueAfter = r.BackupOverdueAfter,
            }),
            Options.Create(new AuditOptions()),
            new WebCertificate(null, TimeProvider.System, NullLogger<WebCertificate>.Instance),
            NullLogger<SecurityNoticeService>.Instance);
    }

    private async Task<string> RaiseTestNoticeAsync()
    {
        var key = "test:" + Guid.NewGuid().ToString("N");
        _notices.Add(key);
        await _fixture.ExecuteAsync(
            "INSERT INTO auth.security_notice (kind, dedupe_key, subject, body) "
            + "VALUES ('test', @key, 'A test notice', 'Raised by OperationsTests.')", ("key", key));
        return key;
    }

    [Fact]
    public async Task A_notice_reaches_each_administrator_through_a_contact_they_proved()
    {
        SkipWithoutDatabase();
        var email = $"{Guid.NewGuid():N}@example.test";
        await CreateAsync(email, "administrator");
        var persian = $"{Guid.NewGuid():N}@example.test";
        var (persianId, _) = await CreateAsync(persian, "administrator");
        await new PostgresAppearanceStore(_fixture.DataSource).SaveAsync(
            persianId, new Dictionary<string, string> { ["language"] = "fa" }, Ct);
        var unproved = $"{Guid.NewGuid():N}@example.test";
        var (unprovedId, _) = await CreateAsync(null, "administrator");
        await _fixture.ExecuteAsync("UPDATE auth.user_account SET email = @e WHERE id = @id", ("e", unproved), ("id", unprovedId));
        var key = await RaiseTestNoticeAsync();
        var delivery = new CapturingDelivery();

        await Service(delivery).RoundAsync(Ct);

        var sent = Assert.Single(delivery.To(email), m => m.Message.Text.Contains("Raised by OperationsTests.", StringComparison.Ordinal));
        Assert.Equal("Quadrasense security: A test notice", sent.Message.Subject);
        var translated = Assert.Single(delivery.To(persian),
            m => m.Message.Text.Contains("Raised by OperationsTests.", StringComparison.Ordinal));
        Assert.Contains("هشدار امنیتی", translated.Message.Subject, StringComparison.Ordinal);
        Assert.Empty(delivery.To(unproved));

        Assert.NotNull(await _fixture.ScalarAsync<DateTime?>(
            "SELECT sent_at FROM auth.security_notice WHERE dedupe_key = @key", ("key", key)));
    }

    [Fact]
    public async Task With_no_channel_a_notice_waits_and_says_why()
    {
        SkipWithoutDatabase();
        var key = await RaiseTestNoticeAsync();

        await Service(new NoChannels()).RoundAsync(Ct);

        Assert.Null(await _fixture.ScalarAsync<DateTime?>(
            "SELECT sent_at FROM auth.security_notice WHERE dedupe_key = @key", ("key", key)));
        Assert.Contains("no mail server or SMS gateway", await _fixture.ScalarAsync<string>(
            "SELECT last_error FROM auth.security_notice WHERE dedupe_key = @key", ("key", key)),
            StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_refused_send_leaves_the_notice_waiting_for_the_next_round()
    {
        SkipWithoutDatabase();
        await CreateAsync($"{Guid.NewGuid():N}@example.test", "administrator");
        var key = await RaiseTestNoticeAsync();

        await Service(new CapturingDelivery { Failing = true }).RoundAsync(Ct);

        Assert.Null(await _fixture.ScalarAsync<DateTime?>(
            "SELECT sent_at FROM auth.security_notice WHERE dedupe_key = @key", ("key", key)));
        Assert.True(await _fixture.ScalarAsync<int>(
            "SELECT attempts FROM auth.security_notice WHERE dedupe_key = @key", ("key", key)) >= 1);
    }

    [Fact]
    public async Task One_replica_leads_a_round()
    {
        SkipWithoutDatabase();
        await using var first = await Notices().TryLeadAsync(Ct);
        Assert.NotNull(first);

        await using var second = await Notices().TryLeadAsync(Ct);
        Assert.Null(second);
    }

    [Fact]
    public void Security_notices_keep_the_incident_detail_in_both_languages()
    {
        var notice = new SecurityNotice(
            1, "account_locked", "An account was locked", "Original detail", DateTimeOffset.UtcNow, null, 0, null);
        var translated = SecurityNoticeService.Message(notice, persian: true);
        Assert.Contains("قفل", translated.Subject, StringComparison.Ordinal);
        Assert.Contains(notice.Body, translated.Text, StringComparison.Ordinal);
        Assert.True(translated.Brief!.Length <= 70);
        Assert.Equal(SecurityNoticeService.Message(notice).Brief, translated.LatinBrief);
    }

    [Fact]
    public void A_text_message_fits_one_part()
    {
        var message = SecurityNoticeService.Message(new SecurityNotice(
            1, "test", "Many failed sign-ins", new string('x', 400), DateTimeOffset.UtcNow, null, 0, null));

        Assert.True(message.Brief!.Length <= 160);
        Assert.StartsWith("Quadrasense: Many failed sign-ins.", message.Brief, StringComparison.Ordinal);

        // 160 characters are one part only in the SMS default alphabet: one character outside it makes the whole
        // text UCS-2, three parts. The cut used to end in '…'.
        Assert.All(message.Brief, c => Assert.True(
            Sqm.Infrastructure.Identity.Delivery.SmsText.Gsm.Contains(c, StringComparison.Ordinal) && c != '\u001b',
            $"'{c}' is not in the SMS default alphabet"));
    }

    private sealed class NoChannels : IContactDelivery
    {
        public bool IsAvailable(ContactChannel channel) => false;

        public Task SendAsync(ContactChannel channel, string destination, OutgoingMessage message, CancellationToken ct) =>
            throw new InvalidOperationException("nothing is configured");
    }

    // ======================================================================= over HTTP

    [Fact]
    public async Task The_metrics_and_the_security_page_read_the_real_state()
    {
        SkipWithoutDatabase();
        var (_, auditor) = await CreateAsync(null, "auditor");

        // A test server's connections have local port 0: a metrics port of 0 is the one they reach. It answers nothing
        // but the metrics, so the pages are asked of a second host.
        using (var scraped = _factory.WithWebHostBuilder(builder => builder.UseSetting("Metrics:Port", "0")))
        using (var client = scraped.CreateClient())
        {
            using var metrics = await client.GetAsync("/metrics", Ct);
            Assert.Equal(System.Net.HttpStatusCode.OK, metrics.StatusCode);
            Assert.StartsWith("text/plain", metrics.Content.Headers.ContentType!.ToString(), StringComparison.Ordinal);
            var text = await metrics.Content.ReadAsStringAsync(Ct);
            Assert.Contains("quadrasense_administrators ", text, StringComparison.Ordinal);
            Assert.Contains("quadrasense_backup_last_success_timestamp_seconds ", text, StringComparison.Ordinal);
        }

        using var host = _factory.WithWebHostBuilder(builder =>
        {
            builder.UseSetting("Auth:TwoStep:SecretKey", Convert.ToBase64String(new byte[32]));
            builder.UseSetting("Auth:TwoStep:RequiredForEveryone", "false");
            builder.UseSetting("Auth:Captcha:Enabled", "false");
        });
        using var browser = new Browser(host);
        using var login = await browser.PostAsync("/api/v1/auth/login", new { username = auditor, password = Password });
        Assert.Equal(System.Net.HttpStatusCode.OK, login.StatusCode);

        using var notices = await browser.GetAsync("/api/v1/security/notices");
        Assert.Equal(System.Net.HttpStatusCode.OK, notices.StatusCode);

        using var backups = await browser.GetAsync("/api/v1/security/backups");
        Assert.Equal(System.Net.HttpStatusCode.OK, backups.StatusCode);
        var state = System.Text.Json.JsonDocument.Parse(await backups.Content.ReadAsStringAsync(Ct)).RootElement;
        Assert.Equal(26, state.GetProperty("overdueAfterHours").GetInt32());
    }

    // ======================================================================= restore authorisation

    private async Task<(long Id, string Username, byte[] Secret)> AdministratorWithAuthenticatorAsync(params string[] roles)
    {
        var (id, username) = await CreateAsync(null, roles.Length == 0 ? ["administrator"] : roles);
        var session = await _fixture.Sessions.CreateAsync(id, null, null, false, Ct);
        var resolved = await _fixture.Sessions.ResolveAsync(session.Token, Ct);
        var setup = await _fixture.TwoStep.BeginSetupAsync(id, Password, IdentityFixture.Context, Ct);
        var secret = Base32Decode(setup!.Secret);
        await _fixture.TwoStep.ConfirmSetupAsync(id, CodeNow(secret), resolved!.SessionId, IdentityFixture.Context, Ct);
        _fixture.Clock.Advance(TimeSpan.FromSeconds(30));
        return (id, username, secret);
    }

    private string CodeNow(byte[] secret) => Totp.Code(secret, Totp.StepAt(_fixture.Clock.GetUtcNow()));

    private RestoreAuthorisation Authoriser() => new(
        new IdentityDataSource(Options.Create(new PostgresOptions { ConnectionString = OwnerConnection })),
        _fixture.TwoStep,
        Options.Create(new PostgresOptions { ConnectionString = OwnerConnection }));

    private const string File = "sqm-20261127T230000Z.dump";

    [Theory]
    [InlineData(File)]
    [InlineData(File + ".gpg")] // encrypted, where the server has a key for it (ADR-042)
    public async Task A_current_authenticator_code_of_an_administrator_authorises_one_restore_of_one_file(string file)
    {
        SkipWithoutDatabase();
        var (_, username, secret) = await AdministratorWithAuthenticatorAsync();

        var result = await Authoriser().AuthoriseAsync(username, file, CodeNow(secret), Ct);

        Assert.True(result.IsGranted, result.Reason);
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(result.Token!));
        var stored = await _fixture.ScalarAsync<string>(
            "SELECT file || ' ' || authorised_by FROM ops.restore_authorisation WHERE token_sha256 = @hash",
            ("hash", hash));
        Assert.Equal($"{file} {username}", stored);
        Assert.InRange(result.ExpiresAt!.Value - DateTimeOffset.UtcNow, TimeSpan.FromMinutes(9), TimeSpan.FromMinutes(11));

        var audited = await _fixture.ScalarAsync<string>(
            "SELECT detail->>'file' FROM audit.event WHERE action = @action AND actor_name = @user AND outcome = 'success' "
            + "ORDER BY id DESC LIMIT 1", ("action", RestoreAuthorisation.Action), ("user", username));
        Assert.Equal(file, audited);

        // The same code twice is refused: it was taken.
        var again = await Authoriser().AuthoriseAsync(username, file, CodeNow(secret), Ct);
        Assert.False(again.IsGranted);
    }

    [Fact]
    public async Task A_wrong_code_is_refused_audited_and_counted_towards_the_lockout()
    {
        SkipWithoutDatabase();
        var (id, username, secret) = await AdministratorWithAuthenticatorAsync();
        var wrong = ((int.Parse(CodeNow(secret), System.Globalization.CultureInfo.InvariantCulture) + 1) % 1_000_000)
            .ToString("D6", System.Globalization.CultureInfo.InvariantCulture);

        var result = await Authoriser().AuthoriseAsync(username, File, wrong, Ct);

        Assert.False(result.IsGranted);
        Assert.Equal(1, (await _fixture.Users.GetAsync(id, Ct))!.FailedLoginCount);
        Assert.Equal("wrong_authenticator_code", await _fixture.ScalarAsync<string>(
            "SELECT detail->>'reason' FROM audit.event WHERE action = @action AND actor_user_id = @id "
            + "AND outcome = 'failure' ORDER BY id DESC LIMIT 1", ("action", RestoreAuthorisation.Action), ("id", id)));
    }

    [Fact]
    public async Task A_recovery_code_does_not_authorise_a_restore()
    {
        SkipWithoutDatabase();
        var (id, username, _) = await AdministratorWithAuthenticatorAsync();
        var codes = await _fixture.TwoStep.RegenerateRecoveryCodesAsync(id, Password, IdentityFixture.Context, Ct);

        var result = await Authoriser().AuthoriseAsync(username, File, codes![0], Ct);

        Assert.False(result.IsGranted);
    }

    [Fact]
    public async Task Only_an_administrator_with_an_authenticator_may_authorise_and_only_a_backup_file()
    {
        SkipWithoutDatabase();
        var (_, analyst, analystSecret) = await AdministratorWithAuthenticatorAsync("analyst");
        var (_, plain) = await CreateAsync(null, "administrator");
        var (_, admin, adminSecret) = await AdministratorWithAuthenticatorAsync();

        Assert.Contains("does not hold", (await Authoriser().AuthoriseAsync(analyst, File, CodeNow(analystSecret), Ct)).Reason,
            StringComparison.Ordinal);
        Assert.Contains("no authenticator", (await Authoriser().AuthoriseAsync(plain, File, "123456", Ct)).Reason,
            StringComparison.Ordinal);
        Assert.Contains("backup job's files", (await Authoriser().AuthoriseAsync(admin, "../etc/passwd", CodeNow(adminSecret), Ct)).Reason,
            StringComparison.Ordinal);
        Assert.Contains("no active account", (await Authoriser().AuthoriseAsync("test.nobody.at.all", File, "123456", Ct)).Reason,
            StringComparison.Ordinal);
    }

    private static byte[] Base32Decode(string text)
    {
        const string alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        var bytes = new List<byte>();
        var buffer = 0;
        var bits = 0;

        foreach (var c in text)
        {
            buffer = (buffer << 5) | alphabet.IndexOf(c, StringComparison.Ordinal);
            bits += 5;

            if (bits >= 8)
            {
                bytes.Add((byte)(buffer >> (bits - 8)));
                bits -= 8;
                buffer &= (1 << bits) - 1;
            }
        }

        return [.. bytes];
    }
}

/// <summary>The metrics endpoint: its port, its format, and that the alert rules watch only names it serves.</summary>
public sealed class MetricsTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;

    public MetricsTests(WebApplicationFactory<Program> factory) => _factory = factory;

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static OperationsSnapshot Everything() => new()
    {
        ChainStatus = "intact", ChainCheckedAt = 1_795_000_000, ChainSealed = 18638, ChainUnsealed = 0,
        SealedThrough = 18638, SentThrough = 18000, ExportFailingSince = 1_795_000_100,
        BackupLastSuccess = 1_795_000_200, BackupLastFailure = 1_794_000_000, BackupLastSizeBytes = 176_392,
        BackupWatchSince = 1_790_000_000, SignInFailures15m = 3, AccountsLocked = 1, NoticesPending = 2,
        Administrators = 1,
    };

    [Fact]
    public void A_reading_is_the_prometheus_text_format()
    {
        var text = MetricsEndpoint.Render(Everything(), exportEnabled: true);

        Assert.Contains("# TYPE quadrasense_audit_chain_intact gauge\nquadrasense_audit_chain_intact 1\n", text, StringComparison.Ordinal);
        Assert.Contains("\nquadrasense_audit_export_backlog_entries 638\n", text, StringComparison.Ordinal);
        Assert.Contains("\nquadrasense_backup_last_size_bytes 176392\n", text, StringComparison.Ordinal);
        Assert.Contains("\nquadrasense_administrators 1\n", text, StringComparison.Ordinal);
        Assert.DoesNotContain("\r", text, StringComparison.Ordinal);
    }

    [Fact]
    public void A_broken_chain_reads_zero_and_an_unchecked_one_reads_nothing()
    {
        var broken = Everything();
        broken.ChainStatus = "broken";
        Assert.Contains("\nquadrasense_audit_chain_intact 0\n", MetricsEndpoint.Render(broken, true), StringComparison.Ordinal);

        var never = Everything();
        never.ChainStatus = null;
        Assert.DoesNotContain("quadrasense_audit_chain_intact", MetricsEndpoint.Render(never, true), StringComparison.Ordinal);
    }

    [Fact]
    public void Before_any_good_backup_the_last_success_is_when_backups_began_to_be_expected()
    {
        var none = Everything();
        none.BackupLastSuccess = null;

        Assert.Contains("\nquadrasense_backup_last_success_timestamp_seconds 1790000000\n",
            MetricsEndpoint.Render(none, false), StringComparison.Ordinal);
    }

    [Fact]
    public void Without_a_collector_no_export_health_is_claimed()
    {
        var text = MetricsEndpoint.Render(Everything(), exportEnabled: false);

        Assert.Contains("\nquadrasense_audit_export_enabled 0\n", text, StringComparison.Ordinal);
        Assert.DoesNotContain("quadrasense_audit_export_failing", text, StringComparison.Ordinal);
    }

    [Fact]
    public void Every_metric_an_alert_rule_names_is_one_the_api_serves()
    {
        var rules = System.IO.File.ReadAllText(Path.Combine(RepositoryRoot(), "deploy", "monitoring", "prometheus-rules.yml"));
        var served = MetricsEndpoint.Render(Everything(), exportEnabled: true, [new SecretExpiry("lodestone", 1_800_000_000)],
            DateTimeOffset.FromUnixTimeSeconds(1_800_000_000));

        var named = Regex.Matches(rules, @"\bquadrasense_[a-z0-9_]+\b", RegexOptions.None, TimeSpan.FromSeconds(1))
            .Select(m => m.Value).Distinct(StringComparer.Ordinal).ToList();

        Assert.NotEmpty(named);

        // A plain sample, or one with labels.
        Assert.All(named, name => Assert.True(
            served.Contains($"\n{name} ", StringComparison.Ordinal) || served.Contains($"\n{name}{{", StringComparison.Ordinal),
            $"{name} is not served"));
    }

    [Fact]
    public void Each_secrets_expiry_is_a_sample_labelled_with_its_client()
    {
        var text = MetricsEndpoint.Render(Everything(), false, [new SecretExpiry("lodestone", 1_800_000_000), new SecretExpiry("tessera", 1_790_000_000)]);

        Assert.Contains("\nquadrasense_integration_client_secret_expiry_timestamp_seconds{client=\"lodestone\"} 1800000000\n", text, StringComparison.Ordinal);
        Assert.Contains("\nquadrasense_integration_client_secret_expiry_timestamp_seconds{client=\"tessera\"} 1790000000\n", text, StringComparison.Ordinal);
        Assert.DoesNotContain("secret_expiry", MetricsEndpoint.Render(Everything(), false, []), StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_route_answers_only_on_the_metrics_port()
    {
        // A test server's connections have no local port (0): the default port, 9464, is never it.
        using var guarded = _factory.WithWebHostBuilder(_ => { });
        using var client = guarded.CreateClient();

        using var response = await client.GetAsync("/metrics", Ct);

        Assert.Equal(System.Net.HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task The_metrics_port_answers_the_metrics_and_the_probes_and_nothing_else()
    {
        // Every connection of a test server arrives at port 0, so here each one arrives at the metrics port.
        using var host = _factory.WithWebHostBuilder(builder => builder.UseSetting("Metrics:Port", "0"));
        using var client = host.CreateClient();

        using var journal = await client.GetAsync("/metrics?scope=recording", Ct);
        Assert.Equal(System.Net.HttpStatusCode.OK, journal.StatusCode);
        using var live = await client.GetAsync("/health/live", Ct);
        Assert.Equal(System.Net.HttpStatusCode.OK, live.StatusCode);

        // The API is on every port Kestrel listens on, and this one is not encrypted where the API's own is.
        using var login = await client.PostAsync("/api/v1/auth/login", new StringContent("{}", Encoding.UTF8, "application/json"), Ct);
        Assert.Equal(System.Net.HttpStatusCode.NotFound, login.StatusCode);
        using var devices = await client.GetAsync("/api/v1/devices/facets", Ct);
        Assert.Equal(System.Net.HttpStatusCode.NotFound, devices.StatusCode);
    }

    private static string RepositoryRoot([CallerFilePath] string source = "")
    {
        foreach (var start in new[] { AppContext.BaseDirectory, Path.GetDirectoryName(source) ?? string.Empty })
        {
            for (var directory = new DirectoryInfo(start); directory is not null; directory = directory.Parent)
            {
                if (System.IO.File.Exists(Path.Combine(directory.FullName, "global.json")))
                {
                    return directory.FullName;
                }
            }
        }

        throw new InvalidOperationException("the repository was not found");
    }
}
