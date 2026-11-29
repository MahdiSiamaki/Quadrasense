using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Sqm.Application.Identity;

namespace Sqm.Integration.Tests;

/// <summary>
/// Sign-in hardening over HTTP (ADR-027): an authenticator for every account, requests nobody asked
/// for leaving the idle window alone, and the API refusing to start without the key it needs.
/// </summary>
public sealed class SignInHardeningEndpointTests
    : IClassFixture<IdentityFixture>, IClassFixture<WebApplicationFactory<Program>>, IAsyncLifetime
{
    private const string Password = "Vx9-quiet-owl-lantern";
    private static readonly string Key = Convert.ToBase64String(new byte[32]);

    private readonly IdentityFixture _fixture;
    private readonly WebApplicationFactory<Program> _factory;
    private readonly List<long> _users = [];

    public SignInHardeningEndpointTests(IdentityFixture fixture, WebApplicationFactory<Program> factory)
    {
        _fixture = fixture;
        _factory = factory;
    }

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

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

    /// <summary>The API as it ships: a key, and an authenticator demanded of every account.</summary>
    private WebApplicationFactory<Program> Host(bool everyone = true) =>
        _factory.WithWebHostBuilder(host =>
        {
            host.UseSetting("Auth:TwoStep:SecretKey", Key);
            host.UseSetting("Auth:TwoStep:RequiredForEveryone", everyone ? "true" : "false");
            host.UseSetting("Auth:Captcha:Enabled", "false");
        });

    private async Task<(long Id, string Username)> CreateAsync(params string[] roles)
    {
        var username = IdentityFixture.UniqueUsername("edge");

        var id = await _fixture.Users.CreateAsync(
            new NewUser(username, "Test Person", null, null, null, roles, MustChangePassword: false),
            Password, "tests", IdentityFixture.Context, Ct);

        _users.Add(id);
        return (id, username);
    }

    // ======================================================================= every account

    [Fact]
    public async Task An_account_with_no_role_at_all_must_set_up_an_authenticator_first()
    {
        SkipWithoutDatabase();
        var (_, username) = await CreateAsync();

        using var host = Host();
        using var browser = new Browser(host);

        var options = await (await browser.GetAsync("/api/v1/auth/options"))
            .Content.ReadFromJsonAsync<JsonElement>(Ct);
        Assert.True(options.GetProperty("twoStepRequiredForEveryone").GetBoolean());

        using var login = await browser.PostAsync(
            "/api/v1/auth/login", new { username, password = Password });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        Assert.True((await login.Content.ReadFromJsonAsync<JsonElement>(Ct))
            .GetProperty("mustSetUpTwoStep").GetBoolean());

        using var blocked = await browser.SendAsync(
            HttpMethod.Put, "/api/v1/auth/me", new { displayName = "Test Person" });
        Assert.Equal(HttpStatusCode.Forbidden, blocked.StatusCode);

        using var setup = await browser.PostAsync(
            "/api/v1/auth/me/two-step/setup", new { currentPassword = Password });
        Assert.Equal(HttpStatusCode.OK, setup.StatusCode);
    }

    [Fact]
    public async Task Switched_off_for_a_test_copy_nobody_is_held_back()
    {
        SkipWithoutDatabase();
        var (_, username) = await CreateAsync();

        using var host = Host(everyone: false);
        using var browser = new Browser(host);

        using var login = await browser.PostAsync(
            "/api/v1/auth/login", new { username, password = Password });

        Assert.False((await login.Content.ReadFromJsonAsync<JsonElement>(Ct))
            .GetProperty("mustSetUpTwoStep").GetBoolean());
    }

    [Fact]
    public async Task Outside_development_the_api_does_not_start_demanding_what_it_cannot_set_up()
    {
        using var host = _factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
            builder.UseSetting("Auth:TwoStep:SecretKey", string.Empty);
            builder.UseSetting("Auth:TwoStep:RequiredForEveryone", "true");
        });

        var refused = Assert.ThrowsAny<Exception>(() => host.CreateClient());

        Assert.Contains("Auth:TwoStep:SecretKey", Flatten(refused), StringComparison.Ordinal);
    }

    private static string Flatten(Exception exception)
    {
        var messages = new List<string>();
        for (Exception? e = exception; e is not null; e = e.InnerException)
        {
            messages.Add(e.Message);
        }

        return string.Join(" | ", messages);
    }

    // ======================================================================= the idle window

    [Fact]
    public async Task A_request_nobody_asked_for_does_not_move_the_idle_window()
    {
        SkipWithoutDatabase();
        var (id, username) = await CreateAsync("viewer");

        using var host = Host(everyone: false);
        using var browser = new Browser(host);

        using var login = await browser.PostAsync(
            "/api/v1/auth/login", new { username, password = Password });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);

        // An hour of idle time left, last seen ten minutes ago: stale enough to be rolled forward.
        await AgeAsync(id);

        using (var poll = await browser.SendAsync(HttpMethod.Get, "/api/v1/auth/me", null,
            new Dictionary<string, string> { ["X-Background-Request"] = "1" }))
        {
            Assert.Equal(HttpStatusCode.OK, poll.StatusCode);
        }

        Assert.InRange(await IdleMinutesLeftAsync(id), 55, 61);

        using (var click = await browser.GetAsync("/api/v1/auth/me"))
        {
            Assert.Equal(HttpStatusCode.OK, click.StatusCode);
        }

        // Rolled to the full eight hours by a request the person made.
        Assert.InRange(await IdleMinutesLeftAsync(id), 470, 481);
    }

    private Task AgeAsync(long userId) => _fixture.ExecuteAsync(
        "UPDATE auth.session SET last_seen_at = now() - interval '10 minutes', "
        + "idle_expires_at = now() + interval '1 hour' WHERE user_id = @id AND revoked_at IS NULL",
        ("id", userId));

    private async Task<double> IdleMinutesLeftAsync(long userId) =>
        await _fixture.ScalarAsync<double>(
            "SELECT (extract(epoch FROM max(idle_expires_at) - now()) / 60)::float8 FROM auth.session "
            + "WHERE user_id = @id AND revoked_at IS NULL", ("id", userId));
}
