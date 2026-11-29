using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Sqm.Application.Identity;
using Sqm.Infrastructure.DataImport;
using Sqm.Infrastructure.Identity;

namespace Sqm.Integration.Tests;

/// <summary>
/// The sign-in policy (ADR-030): kept in the database, changed on the Security page, and honoured by every
/// path that signs a person in, locks them out or takes a new password.
/// </summary>
/// <remarks>
/// Each component is built here with a policy of its own, so the shared row the rest of the suite reads
/// never changes under another test. The row itself is changed only by the tests of the page, which
/// change knobs no other test depends on and put it back.
/// </remarks>
[Collection("SignInPolicy")]
public sealed class SignInPolicyTests
    : IClassFixture<IdentityFixture>, IClassFixture<WebApplicationFactory<Program>>, IAsyncLifetime
{
    private const string PasswordA = "Vx9-quiet-owl-lantern";
    private const string PasswordB = "Zq4-amber-river-stone";
    private const string PasswordC = "Kp7-silver-moss-harbor";

    private static readonly SignInPolicy Shipped = SignInPolicy.FromOptions(new AuthOptions());

    private readonly IdentityFixture _fixture;
    private readonly WebApplicationFactory<Program> _factory;
    private readonly List<long> _users = [];

    public SignInPolicyTests(IdentityFixture fixture, WebApplicationFactory<Program> factory)
    {
        _fixture = fixture;
        _factory = factory;
    }

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static IOptions<AuthOptions> Auth => Options.Create(new AuthOptions());

    private static IOptions<PostgresOptions> Postgres => Options.Create(
        new PostgresOptions { ConnectionString = IdentityFixture.ConnectionString });

    public ValueTask InitializeAsync() => ValueTask.CompletedTask;

    public async ValueTask DisposeAsync()
    {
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

    private PostgresUserDirectory Directory(SignInPolicy policy) => new(
        _fixture.DataSource, new Argon2PasswordHasher(Auth), Auth, Postgres,
        NullLogger<PostgresUserDirectory>.Instance, new FixedSignInPolicy(policy));

    private PostgresSessionStore Sessions(SignInPolicy policy) =>
        new(_fixture.DataSource, Auth, Postgres, new FixedSignInPolicy(policy));

    private LocalPasswordAuthenticator Authenticator(SignInPolicy policy) => new(
        _fixture.DataSource, new Argon2PasswordHasher(Auth), Auth, Postgres,
        NullLogger<LocalPasswordAuthenticator>.Instance, new FixedSignInPolicy(policy));

    private async Task<(long Id, string Username)> CreateAsync(string? email = null, params string[] roles)
    {
        var username = IdentityFixture.UniqueUsername("pol");
        var id = await _fixture.Users.CreateAsync(
            new NewUser(username, "Test Person", email, null, null, roles, MustChangePassword: false),
            PasswordA, "tests", IdentityFixture.Context, Ct);
        _users.Add(id);

        if (email is not null)
        {
            await _fixture.ExecuteAsync(
                "UPDATE auth.user_account SET email_verified_at = now() WHERE id = @id", ("id", id));
        }

        return (id, username);
    }

    // ======================================================================= the lockout

    [Fact]
    public async Task An_account_locks_after_the_policys_number_of_failures()
    {
        SkipWithoutDatabase();
        var (strictId, strict) = await CreateAsync();
        var (lenientId, lenient) = await CreateAsync();

        for (var i = 0; i < 3; i++)
        {
            await Authenticator(Shipped with { LockoutAttempts = 3 }).AuthenticateAsync(strict, "wrong", IdentityFixture.Context, Ct);
            await Authenticator(Shipped).AuthenticateAsync(lenient, "wrong", IdentityFixture.Context, Ct);
        }

        Assert.NotNull((await _fixture.Users.GetAsync(strictId, Ct))!.LockedUntil);
        Assert.Null((await _fixture.Users.GetAsync(lenientId, Ct))!.LockedUntil);
    }

    [Fact]
    public async Task The_first_lock_lasts_the_policys_minutes()
    {
        SkipWithoutDatabase();
        var (id, username) = await CreateAsync();

        for (var i = 0; i < 3; i++)
        {
            await Authenticator(Shipped with { LockoutAttempts = 3, LockoutFirstMinutes = 20, LockoutLongestMinutes = 60 })
                .AuthenticateAsync(username, "wrong", IdentityFixture.Context, Ct);
        }

        var locked = (await _fixture.Users.GetAsync(id, Ct))!.LockedUntil!.Value - DateTimeOffset.UtcNow;
        Assert.InRange(locked, TimeSpan.FromMinutes(19), TimeSpan.FromMinutes(21));
    }

    // ======================================================================= passwords

    [Fact]
    public async Task A_new_password_must_be_as_long_as_the_policy_says()
    {
        SkipWithoutDatabase();
        var (id, _) = await CreateAsync();

        await Assert.ThrowsAsync<PasswordPolicyException>(() =>
            Directory(Shipped with { PasswordMinLength = 25 }).ResetPasswordAsync(id, PasswordB, "tests", IdentityFixture.Context, Ct));

        Assert.True(await Directory(Shipped).ResetPasswordAsync(id, PasswordB, "tests", IdentityFixture.Context, Ct));
    }

    [Fact]
    public async Task A_password_older_than_the_policy_allows_must_be_changed()
    {
        SkipWithoutDatabase();
        var (id, _) = await CreateAsync();
        await _fixture.ExecuteAsync(
            "UPDATE auth.user_account SET password_updated_at = now() - interval '31 days' WHERE id = @id", ("id", id));

        var ageing = Shipped with { PasswordMaxAgeDays = 30 };
        var session = await Sessions(ageing).CreateAsync(id, null, null, false, Ct);

        Assert.True((await Sessions(ageing).ResolveAsync(session.Token, Ct))!.User.MustChangePassword);
        Assert.True((await Directory(ageing).GetAsync(id, Ct))!.MustChangePassword);

        // Off, as shipped: the same password is fine.
        Assert.False((await Sessions(Shipped).ResolveAsync(session.Token, Ct))!.User.MustChangePassword);
        Assert.False((await Directory(Shipped).GetAsync(id, Ct))!.MustChangePassword);
    }

    [Fact]
    public async Task Earlier_passwords_are_refused_as_far_back_as_the_policy_says_and_no_further()
    {
        SkipWithoutDatabase();
        var (id, _) = await CreateAsync();
        var keepsTwo = Directory(Shipped with { PasswordHistory = 2 });
        var session = Guid.NewGuid();

        Assert.True(await keepsTwo.ChangeOwnPasswordAsync(id, PasswordA, PasswordB, session, IdentityFixture.Context, Ct));

        var back = await Assert.ThrowsAsync<PasswordPolicyException>(() =>
            keepsTwo.ChangeOwnPasswordAsync(id, PasswordB, PasswordA, session, IdentityFixture.Context, Ct));
        Assert.Contains("last 2", back.Message, StringComparison.Ordinal);

        Assert.True(await keepsTwo.ChangeOwnPasswordAsync(id, PasswordB, PasswordC, session, IdentityFixture.Context, Ct));

        // A is three passwords ago now: past what two remembers. And only one earlier hash is kept.
        Assert.True(await keepsTwo.ChangeOwnPasswordAsync(id, PasswordC, PasswordA, session, IdentityFixture.Context, Ct));
        Assert.Equal(1, await _fixture.ScalarAsync<long>(
            "SELECT count(*) FROM auth.password_history WHERE user_id = @id", ("id", id)));
    }

    [Fact]
    public async Task Lowered_history_looks_back_no_further_than_its_new_number()
    {
        SkipWithoutDatabase();
        var (id, _) = await CreateAsync();
        var session = Guid.NewGuid();

        // Under three, A and B are kept as C becomes the password.
        var keepsThree = Directory(Shipped with { PasswordHistory = 3 });
        Assert.True(await keepsThree.ChangeOwnPasswordAsync(id, PasswordA, PasswordB, session, IdentityFixture.Context, Ct));
        Assert.True(await keepsThree.ChangeOwnPasswordAsync(id, PasswordB, PasswordC, session, IdentityFixture.Context, Ct));

        // Lowered to two - C and the one before it, B - A is free again, though its hash is still kept.
        var keepsTwo = Directory(Shipped with { PasswordHistory = 2 });
        await Assert.ThrowsAsync<PasswordPolicyException>(() =>
            keepsTwo.ChangeOwnPasswordAsync(id, PasswordC, PasswordB, session, IdentityFixture.Context, Ct));
        Assert.True(await keepsTwo.ChangeOwnPasswordAsync(id, PasswordC, PasswordA, session, IdentityFixture.Context, Ct));
    }

    [Fact]
    public async Task With_history_on_the_current_password_is_refused_and_off_nothing_is_kept()
    {
        SkipWithoutDatabase();
        var (id, _) = await CreateAsync();
        var session = Guid.NewGuid();

        await Assert.ThrowsAsync<PasswordPolicyException>(() =>
            Directory(Shipped with { PasswordHistory = 1 }).ChangeOwnPasswordAsync(id, PasswordA, PasswordA, session, IdentityFixture.Context, Ct));

        Assert.True(await Directory(Shipped).ChangeOwnPasswordAsync(id, PasswordA, PasswordB, session, IdentityFixture.Context, Ct));
        Assert.Equal(0, await _fixture.ScalarAsync<long>(
            "SELECT count(*) FROM auth.password_history WHERE user_id = @id", ("id", id)));
    }

    [Fact]
    public async Task After_an_administrators_reset_the_password_it_replaced_cannot_come_back()
    {
        SkipWithoutDatabase();
        var (id, _) = await CreateAsync();
        var keepsThree = Directory(Shipped with { PasswordHistory = 3 });

        Assert.True(await keepsThree.ResetPasswordAsync(id, PasswordB, "tests", IdentityFixture.Context, Ct));

        await Assert.ThrowsAsync<PasswordPolicyException>(() =>
            keepsThree.ChangeOwnPasswordAsync(id, PasswordB, PasswordA, Guid.NewGuid(), IdentityFixture.Context, Ct));
    }

    [Fact]
    public async Task Recovery_refuses_an_earlier_password_without_spending_the_code()
    {
        SkipWithoutDatabase();
        var email = $"{Guid.NewGuid():N}@example.test";
        var (id, username) = await CreateAsync(email);
        var delivery = new CapturingDelivery();
        var recovery = new PostgresAccountRecovery(
            _fixture.DataSource, new Argon2PasswordHasher(Auth), delivery, new RecordingOutbox(), Auth, Postgres,
            NullLogger<PostgresAccountRecovery>.Instance, new FixedSignInPolicy(Shipped with { PasswordHistory = 2 }));

        await recovery.SendCodeAsync(email, ContactChannel.Email, IdentityFixture.Context, Ct);
        var code = delivery.LatestCode(email);

        await Assert.ThrowsAsync<PasswordPolicyException>(() =>
            recovery.CompleteAsync(email, code, PasswordA, IdentityFixture.Context, Ct));

        Assert.True(await recovery.CompleteAsync(email, code, PasswordB, IdentityFixture.Context, Ct));
        Assert.Equal(LoginStatus.Success,
            (await _fixture.Authenticator.AuthenticateAsync(username, PasswordB, IdentityFixture.Context, Ct)).Status);
        Assert.NotEqual(0, id);
    }

    // ======================================================================= sessions

    [Fact]
    public async Task A_session_lasts_the_policys_hours_and_idles_out_after_its_minutes()
    {
        SkipWithoutDatabase();
        var (id, _) = await CreateAsync();

        var short_ = await Sessions(Shipped with { SessionHours = 2, IdleMinutes = 30 }).CreateAsync(id, null, null, false, Ct);
        Assert.InRange(short_.AbsoluteExpiresAt - DateTimeOffset.UtcNow, TimeSpan.FromMinutes(119), TimeSpan.FromMinutes(121));
        Assert.InRange(short_.IdleExpiresAt - DateTimeOffset.UtcNow, TimeSpan.FromMinutes(29), TimeSpan.FromMinutes(31));

        // No idle sign-out: the session lasts its hours however long it sits.
        var noIdle = await Sessions(Shipped with { SessionHours = 3, IdleMinutes = 0 }).CreateAsync(id, null, null, false, Ct);
        Assert.InRange(noIdle.IdleExpiresAt - noIdle.AbsoluteExpiresAt, TimeSpan.FromSeconds(-2), TimeSpan.FromSeconds(2));
    }

    [Fact]
    public async Task Remember_me_is_honoured_only_while_the_policy_offers_it()
    {
        SkipWithoutDatabase();
        var (id, _) = await CreateAsync();

        var off = await Sessions(Shipped with { RememberDays = 0 }).CreateAsync(id, null, null, remembered: true, Ct);
        Assert.False(off.Remembered);
        Assert.InRange(off.AbsoluteExpiresAt - DateTimeOffset.UtcNow, TimeSpan.FromHours(23.9), TimeSpan.FromHours(24.1));

        var on = await Sessions(Shipped with { RememberDays = 3 }).CreateAsync(id, null, null, remembered: true, Ct);
        Assert.True(on.Remembered);
        Assert.InRange(on.AbsoluteExpiresAt - DateTimeOffset.UtcNow, TimeSpan.FromDays(2.99), TimeSpan.FromDays(3.01));
    }

    // ======================================================================= one connection is enough

    /// <summary>
    /// Every path reads the policy before it takes its connection. A reading past the policy's cache takes a
    /// connection of its own, so a path that read it while holding one needed two from one pool at once - and a
    /// busy pool, each connection held by a request waiting for a second, waits on itself until it times out.
    /// With a pool of one and nothing cached, that order fails at the first step; this one cannot.
    /// </summary>
    [Fact]
    public async Task With_one_connection_in_the_pool_no_path_waits_on_itself_for_the_policy()
    {
        SkipWithoutDatabase();
        var (id, username) = await CreateAsync();

        await using var single = new IdentityDataSource(Options.Create(new PostgresOptions
        {
            ConnectionString = IdentityFixture.ConnectionString + ";Maximum Pool Size=1;Timeout=3",
        }));
        var hasher = new Argon2PasswordHasher(Auth);

        // A store of its own for each path, so that each starts with nothing cached.
        PostgresSignInPolicyStore Cold() => new(single, Auth, Postgres);

        PostgresUserDirectory Users(ISignInPolicyStore policy) => new(
            single, hasher, Auth, Postgres, NullLogger<PostgresUserDirectory>.Instance, policy);

        using (var policy = Cold())
        {
            Assert.Null(await new PostgresSessionStore(single, Auth, Postgres, policy).ResolveAsync("no-such-session", Ct));
        }

        using (var policy = Cold())
        {
            Assert.NotNull(await Users(policy).GetAsync(id, Ct));
        }

        using (var policy = Cold())
        {
            var outcome = await new LocalPasswordAuthenticator(
                    single, hasher, Auth, Postgres, NullLogger<LocalPasswordAuthenticator>.Instance, policy)
                .AuthenticateAsync(username, PasswordC, IdentityFixture.Context, Ct);
            Assert.Equal(LoginStatus.InvalidCredentials, outcome.Status);
        }

        using (var policy = Cold())
        {
            Assert.True(await Users(policy).ChangeOwnPasswordAsync(
                id, PasswordA, PasswordB, Guid.NewGuid(), IdentityFixture.Context, Ct));
        }

        using (var policy = Cold())
        {
            Assert.True(await Users(policy).ResetPasswordAsync(id, PasswordC, "tests", IdentityFixture.Context, Ct));
        }
    }

    // ======================================================================= the stored policy and its page

    private PostgresSignInPolicyStore Store() => new(_fixture.DataSource, Auth, Postgres);

    [Fact]
    public async Task The_stored_policy_starts_where_configuration_was()
    {
        SkipWithoutDatabase();
        using var store = Store();

        Assert.Equal(Shipped, await store.GetAsync(Ct));
    }

    [Fact]
    public async Task A_policy_out_of_range_is_refused_with_why()
    {
        SkipWithoutDatabase();
        using var store = Store();

        foreach (var wrong in new[]
        {
            Shipped with { SessionHours = 25 },
            Shipped with { IdleMinutes = 3 },
            Shipped with { LockoutAttempts = 2 },
            Shipped with { LockoutFirstMinutes = 20, LockoutLongestMinutes = 10 },
            Shipped with { PasswordMinLength = 8 },
            Shipped with { PasswordMaxAgeDays = 10 },
            Shipped with { PasswordHistory = 13 },
        })
        {
            Assert.NotEmpty(wrong.Problems());
            await Assert.ThrowsAsync<ArgumentException>(() => store.UpdateAsync(wrong, "tests", IdentityFixture.Context, Ct));
        }

        Assert.Equal(Shipped, await store.GetAsync(Ct));
    }

    [Fact]
    public async Task A_change_is_stored_audited_with_what_it_was_and_seen_by_another_replica()
    {
        SkipWithoutDatabase();
        using var store = Store();
        var changed = Shipped with { PasswordHistory = 3, PasswordMaxAgeDays = 365 };

        try
        {
            Assert.Equal(changed, await store.UpdateAsync(changed, "tests", IdentityFixture.Context, Ct));

            using var replica = Store();
            Assert.Equal(changed, await replica.GetAsync(Ct));

            var audited = await _fixture.ScalarAsync<string>(
                "SELECT (detail->'before'->>'passwordHistory') || '>' || (detail->'after'->>'passwordHistory') "
                + "FROM audit.event WHERE action = 'system.sign_in_policy.update' ORDER BY id DESC LIMIT 1");
            Assert.Equal("0>3", audited);
        }
        finally
        {
            await store.UpdateAsync(Shipped, "tests", IdentityFixture.Context, Ct);
        }
    }

    [Fact]
    public async Task Turning_history_off_forgets_every_earlier_password()
    {
        SkipWithoutDatabase();
        var (id, _) = await CreateAsync();
        await Directory(Shipped with { PasswordHistory = 3 })
            .ChangeOwnPasswordAsync(id, PasswordA, PasswordB, Guid.NewGuid(), IdentityFixture.Context, Ct);
        Assert.Equal(1, await _fixture.ScalarAsync<long>(
            "SELECT count(*) FROM auth.password_history WHERE user_id = @id", ("id", id)));

        using var store = Store();
        try
        {
            await store.UpdateAsync(Shipped with { PasswordHistory = 3 }, "tests", IdentityFixture.Context, Ct);
        }
        finally
        {
            await store.UpdateAsync(Shipped, "tests", IdentityFixture.Context, Ct);
        }

        Assert.Equal(0, await _fixture.ScalarAsync<long>(
            "SELECT count(*) FROM auth.password_history WHERE user_id = @id", ("id", id)));
    }

    [Fact]
    public async Task An_auditor_reads_the_policy_and_only_an_administrator_changes_it()
    {
        SkipWithoutDatabase();
        var (_, auditor) = await CreateAsync(null, "auditor");
        var (_, admin) = await CreateAsync(null, "administrator");

        using var host = _factory.WithWebHostBuilder(builder =>
        {
            builder.UseSetting("Auth:TwoStep:SecretKey", Convert.ToBase64String(new byte[32]));
            builder.UseSetting("Auth:TwoStep:RequiredForEveryone", "false");
            builder.UseSetting("Auth:Captcha:Enabled", "false");
        });

        var body = new
        {
            Shipped.SessionHours, Shipped.IdleMinutes, Shipped.RememberDays, Shipped.LockoutAttempts,
            Shipped.LockoutFirstMinutes, Shipped.LockoutLongestMinutes, Shipped.PasswordMinLength,
            Shipped.PasswordMaxAgeDays, PasswordHistory = 2,
        };

        using (var browser = new Browser(host))
        {
            await browser.PostAsync("/api/v1/auth/login", new { username = auditor, password = PasswordA });

            using var read = await browser.GetAsync("/api/v1/security/policy");
            Assert.Equal(HttpStatusCode.OK, read.StatusCode);
            Assert.Equal(24, (await read.Content.ReadFromJsonAsync<JsonElement>(Ct)).GetProperty("sessionHours").GetInt32());

            using var refused = await browser.SendAsync(HttpMethod.Put, "/api/v1/security/policy", body);
            Assert.Equal(HttpStatusCode.Forbidden, refused.StatusCode);
        }

        using var store = Store();
        try
        {
            using var browser = new Browser(host);
            await browser.PostAsync("/api/v1/auth/login", new { username = admin, password = PasswordA });

            using var wrong = await browser.SendAsync(HttpMethod.Put, "/api/v1/security/policy", body with { SessionHours = 0 });
            Assert.Equal(HttpStatusCode.BadRequest, wrong.StatusCode);
            Assert.True((await wrong.Content.ReadFromJsonAsync<JsonElement>(Ct)).GetProperty("errors").TryGetProperty("sessionHours", out _));

            using var changed = await browser.SendAsync(HttpMethod.Put, "/api/v1/security/policy", body);
            Assert.Equal(HttpStatusCode.OK, changed.StatusCode);
            Assert.Equal(2, (await store.GetAsync(Ct)).PasswordHistory);
        }
        finally
        {
            await store.UpdateAsync(Shipped, "tests", IdentityFixture.Context, Ct);
        }
    }
}
