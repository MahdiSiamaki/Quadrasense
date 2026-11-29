using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Dapper;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Options;
using Npgsql;
using Sqm.Application.Identity;
using Sqm.Application.Integration;
using Sqm.Application.Operations;
using Sqm.Infrastructure.DataImport;
using Sqm.Infrastructure.Identity;
using Sqm.Infrastructure.Integration;
using Sqm.Infrastructure.Operations;

namespace Sqm.Integration.Tests;

/// <summary>
/// The limits on the systems that call the integration API (ADR-030): the addresses they may call from, and
/// a secret that expires - each refusal told to whoever knew the secret, and recorded.
/// </summary>
public sealed class IntegrationClientLimitsTests
    : IClassFixture<IdentityFixture>, IClassFixture<WebApplicationFactory<Program>>, IAsyncLifetime
{
    private const string Prefix = "ltest-";
    private const string Password = "Vx9-quiet-owl-lantern";

    private readonly string _run = Guid.NewGuid().ToString("N")[..10];
    private readonly IdentityFixture _fixture;
    private readonly WebApplicationFactory<Program> _factory;
    private readonly List<long> _users = [];

    public IntegrationClientLimitsTests(IdentityFixture fixture, WebApplicationFactory<Program> factory)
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

        if (!_fixture.IsAvailable)
        {
            return;
        }

        // The application role may not delete a client, by design; the owner cleans up.
        await using var owner = new NpgsqlConnection(ImportQueueFixture.ConnectionString);
        await owner.OpenAsync();
        await owner.ExecuteAsync(
            "DELETE FROM auth.security_notice WHERE kind = 'client_secret_expiring' AND body LIKE @p; "
            + "DELETE FROM integration.client WHERE client_id LIKE @p",
            new { p = $"%{Prefix}{_run}%" });
    }

    private void SkipWithoutDatabase()
    {
        if (!_fixture.IsAvailable)
        {
            Assert.Skip(_fixture.UnavailableReason ?? "no database");
        }
    }

    private PostgresIntegrationClientStore Clients() => new(
        _fixture.DataSource, Options.Create(new IntegrationOptions()), TimeProvider.System);

    private async Task<IssuedSecret> RegisterAsync(params string[] networks)
    {
        var issued = await Clients().CreateAsync(new NewIntegrationClient(
            $"{Prefix}{_run}-{Guid.NewGuid().ToString("N")[..6]}", "Limits test", string.Empty,
            [IntegrationScopes.InventoryRead], networks), "tests", Ct);
        return issued!;
    }

    // ======================================================================= where from

    [Fact]
    public async Task A_client_with_an_allowlist_gets_a_token_only_from_inside_it()
    {
        SkipWithoutDatabase();
        var issued = await RegisterAsync("10.20.0.0/16", "192.168.7.9/32");
        var id = issued.Client.ClientId;

        Assert.Equal(TokenGrantOutcome.Issued, (await Clients().GrantAsync(id, issued.Secret, null, "10.20.4.5", Ct)).Outcome);
        Assert.Equal(TokenGrantOutcome.Issued, (await Clients().GrantAsync(id, issued.Secret, null, "192.168.7.9", Ct)).Outcome);
        Assert.Equal(TokenGrantOutcome.AddressNotAllowed, (await Clients().GrantAsync(id, issued.Secret, null, "10.21.0.1", Ct)).Outcome);

        // How Kestrel reports an IPv4 client on a dual-stack socket is the same address.
        Assert.Equal(TokenGrantOutcome.Issued, (await Clients().GrantAsync(id, issued.Secret, null, "::ffff:10.20.4.5", Ct)).Outcome);

        // An address the server does not know is in no network.
        Assert.Equal(TokenGrantOutcome.AddressNotAllowed, (await Clients().GrantAsync(id, issued.Secret, null, null, Ct)).Outcome);
    }

    [Fact]
    public async Task The_allowlist_is_told_only_to_whoever_knew_the_secret()
    {
        SkipWithoutDatabase();
        var issued = await RegisterAsync("10.20.0.0/16");

        var guess = await Clients().GrantAsync(issued.Client.ClientId, issued.Secret + "x", null, "10.99.0.1", Ct);

        Assert.Equal(TokenGrantOutcome.InvalidClient, guess.Outcome);
    }

    [Fact]
    public async Task Without_an_allowlist_a_client_may_call_from_anywhere()
    {
        SkipWithoutDatabase();
        var issued = await RegisterAsync();

        Assert.Equal(TokenGrantOutcome.Issued,
            (await Clients().GrantAsync(issued.Client.ClientId, issued.Secret, null, "203.0.113.7", Ct)).Outcome);
        Assert.Empty(issued.Client.AllowedNetworks!);
    }

    [Fact]
    public async Task A_token_used_from_outside_the_allowlist_resolves_as_not_allowed()
    {
        SkipWithoutDatabase();
        var issued = await RegisterAsync("10.20.0.0/16");
        var token = (await Clients().GrantAsync(issued.Client.ClientId, issued.Secret, null, "10.20.0.1", Ct)).AccessToken!;

        Assert.True((await Clients().ResolveAsync(token, "10.20.9.9", Ct))!.AddressAllowed);
        Assert.False((await Clients().ResolveAsync(token, "172.16.0.1", Ct))!.AddressAllowed);
    }

    [Fact]
    public async Task Leaving_the_allowlist_out_of_a_change_keeps_it_and_an_empty_one_clears_it()
    {
        SkipWithoutDatabase();
        var issued = await RegisterAsync("10.20.0.0/16");
        var c = issued.Client;

        var kept = await Clients().UpdateAsync(c.Id, new IntegrationClientChange(c.DisplayName, c.Description, c.Scopes, true), "tests", Ct);
        Assert.Equal(["10.20.0.0/16"], kept!.AllowedNetworks!);

        var cleared = await Clients().UpdateAsync(c.Id, new IntegrationClientChange(c.DisplayName, c.Description, c.Scopes, true, []), "tests", Ct);
        Assert.Empty(cleared!.AllowedNetworks!);
    }

    // ======================================================================= until when

    [Fact]
    public async Task A_secret_works_for_a_year_and_not_after()
    {
        SkipWithoutDatabase();
        var issued = await RegisterAsync();
        Assert.InRange(issued.Client.SecretExpiresAt!.Value - DateTimeOffset.UtcNow, TimeSpan.FromDays(364.9), TimeSpan.FromDays(365.1));

        await _fixture.ExecuteAsync(
            "UPDATE integration.client SET secret_expires_at = now() - interval '1 minute' WHERE id = @id", ("id", issued.Client.Id));

        Assert.Equal(TokenGrantOutcome.SecretExpired,
            (await Clients().GrantAsync(issued.Client.ClientId, issued.Secret, null, "10.0.0.1", Ct)).Outcome);

        // A new secret starts a new year.
        var rotated = await Clients().RotateSecretAsync(issued.Client.Id, "tests", Ct);
        Assert.InRange(rotated!.Client.SecretExpiresAt!.Value - DateTimeOffset.UtcNow, TimeSpan.FromDays(364.9), TimeSpan.FromDays(365.1));
        Assert.Equal(TokenGrantOutcome.Issued,
            (await Clients().GrantAsync(issued.Client.ClientId, rotated.Secret, null, "10.0.0.1", Ct)).Outcome);
    }

    [Fact]
    public async Task The_administrators_are_told_before_a_secret_expires()
    {
        SkipWithoutDatabase();
        var issued = await RegisterAsync();
        await _fixture.ExecuteAsync(
            "UPDATE integration.client SET secret_expires_at = date_trunc('second', now()) + interval '5 days' WHERE id = @id",
            ("id", issued.Client.Id));
        var key = await _fixture.ScalarAsync<string>(
            "SELECT 'client_secret_expiring:' || id || ':' || floor(extract(epoch FROM secret_expires_at))::bigint "
            + "FROM integration.client WHERE id = @id", ("id", issued.Client.Id));

        var notices = new PostgresSecurityNoticeStore(_fixture.DataSource,
            Options.Create(new PostgresOptions { ConnectionString = IdentityFixture.ConnectionString }));
        var rules = new NoticeRules(1_000_000, TimeSpan.FromMinutes(10), TimeSpan.FromDays(3650), false, TimeSpan.FromMinutes(15));

        await notices.RaiseDueAsync(rules, Ct);
        await notices.RaiseDueAsync(rules, Ct);

        var body = await _fixture.ScalarAsync<string>(
            "SELECT body FROM auth.security_notice WHERE dedupe_key = @key", ("key", key!));
        Assert.Contains(issued.Client.ClientId, body, StringComparison.Ordinal);
        Assert.Equal(1, await _fixture.ScalarAsync<long>(
            "SELECT count(*) FROM auth.security_notice WHERE dedupe_key = @key", ("key", key!)));
    }

    // ======================================================================= over HTTP

    private WebApplicationFactory<Program> Host() => _factory.WithWebHostBuilder(builder =>
    {
        builder.UseSetting("Auth:TwoStep:SecretKey", Convert.ToBase64String(new byte[32]));
        builder.UseSetting("Auth:TwoStep:RequiredForEveryone", "false");
        builder.UseSetting("Auth:Captcha:Enabled", "false");
    });

    private static FormUrlEncodedContent Credentials(IssuedSecret issued) => new(new Dictionary<string, string>
    {
        ["grant_type"] = "client_credentials",
        ["client_id"] = issued.Client.ClientId,
        ["client_secret"] = issued.Secret,
    });

    [Fact]
    public async Task The_token_endpoint_says_why_it_refused_and_the_audit_log_keeps_it()
    {
        SkipWithoutDatabase();

        // A test server's requests come from no address at all, so any allowlist leaves them out.
        var fenced = await RegisterAsync("10.20.0.0/16");
        var expired = await RegisterAsync();
        await _fixture.ExecuteAsync(
            "UPDATE integration.client SET secret_expires_at = now() - interval '1 minute' WHERE id = @id", ("id", expired.Client.Id));

        using var host = Host();
        using var client = host.CreateClient();

        using (var refused = await client.PostAsync("/api/integration/v1/oauth/token", Credentials(fenced), Ct))
        {
            Assert.Equal(HttpStatusCode.Unauthorized, refused.StatusCode);
            var error = await refused.Content.ReadFromJsonAsync<JsonElement>(Ct);
            Assert.Equal("invalid_client", error.GetProperty("error").GetString());
            Assert.Contains("address", error.GetProperty("error_description").GetString(), StringComparison.Ordinal);
        }

        using (var refused = await client.PostAsync("/api/integration/v1/oauth/token", Credentials(expired), Ct))
        {
            Assert.Contains("expired", (await refused.Content.ReadFromJsonAsync<JsonElement>(Ct))
                .GetProperty("error_description").GetString(), StringComparison.Ordinal);
        }

        Assert.Equal("address not allowed", await _fixture.ScalarAsync<string>(
            "SELECT detail->>'reason' FROM audit.event WHERE action = 'integration.token.refused' AND actor_name = @a "
            + "ORDER BY id DESC LIMIT 1", ("a", $"client:{fenced.Client.ClientId}")));
        Assert.Equal("secret expired", await _fixture.ScalarAsync<string>(
            "SELECT detail->>'reason' FROM audit.event WHERE action = 'integration.token.refused' AND actor_name = @a "
            + "ORDER BY id DESC LIMIT 1", ("a", $"client:{expired.Client.ClientId}")));
    }

    [Fact]
    public async Task A_token_that_left_its_allowlist_opens_nothing_and_the_refusal_is_recorded()
    {
        SkipWithoutDatabase();

        // Issued inside the allowlist; a test server's requests come from no address, outside every list.
        var fenced = await RegisterAsync("10.20.0.0/16");
        var token = (await Clients().GrantAsync(fenced.Client.ClientId, fenced.Secret, null, "10.20.0.1", Ct)).AccessToken!;
        var open = await RegisterAsync();
        var openToken = (await Clients().GrantAsync(open.Client.ClientId, open.Secret, null, null, Ct)).AccessToken!;

        using var host = Host();
        using var client = host.CreateClient();

        using (var request = new HttpRequestMessage(HttpMethod.Get, "/api/integration/v1/status"))
        {
            request.Headers.Authorization = new("Bearer", token);
            using var refused = await client.SendAsync(request, Ct);
            Assert.Equal(HttpStatusCode.Unauthorized, refused.StatusCode);
        }

        using (var request = new HttpRequestMessage(HttpMethod.Get, "/api/integration/v1/status"))
        {
            request.Headers.Authorization = new("Bearer", openToken);
            using var allowed = await client.SendAsync(request, Ct);
            Assert.Equal(HttpStatusCode.OK, allowed.StatusCode);
        }

        Assert.Equal("address not allowed", await _fixture.ScalarAsync<string>(
            "SELECT detail->>'reason' FROM audit.event WHERE action = 'integration.request.refused' AND target_id = @c "
            + "ORDER BY id DESC LIMIT 1", ("c", fenced.Client.ClientId)));
    }

    [Fact]
    public async Task An_administrator_names_addresses_and_networks_and_nonsense_is_refused()
    {
        SkipWithoutDatabase();
        var admin = IdentityFixture.UniqueUsername("lim");
        _users.Add(await _fixture.Users.CreateAsync(
            new NewUser(admin, "Test Person", null, null, null, ["administrator"], MustChangePassword: false),
            Password, "tests", IdentityFixture.Context, Ct));

        using var host = Host();
        using var browser = new Browser(host);
        await browser.PostAsync("/api/v1/auth/login", new { username = admin, password = Password });

        using (var wrong = await browser.PostAsync("/api/v1/integration/clients", new
        {
            clientId = $"{Prefix}{_run}-bad", displayName = "Limits test", description = "", scopes = new[] { IntegrationScopes.InventoryRead },
            allowedNetworks = new[] { "10.0.0.0/8", "not an address", "10.0.0.5/8" },
        }))
        {
            Assert.Equal(HttpStatusCode.BadRequest, wrong.StatusCode);
            var problem = (await wrong.Content.ReadFromJsonAsync<JsonElement>(Ct)).GetProperty("errors").GetProperty("allowedNetworks")[0].GetString();
            Assert.Contains("not an address", problem, StringComparison.Ordinal);
            Assert.Contains("10.0.0.5/8", problem, StringComparison.Ordinal);
        }

        using var created = await browser.PostAsync("/api/v1/integration/clients", new
        {
            clientId = $"{Prefix}{_run}-ok", displayName = "Limits test", description = "", scopes = new[] { IntegrationScopes.InventoryRead },
            allowedNetworks = new[] { "10.0.0.5", "fd00::/8", " 192.168.0.0/24 " },
        });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var info = (await created.Content.ReadFromJsonAsync<JsonElement>(Ct)).GetProperty("client");
        Assert.Equal(["10.0.0.5/32", "fd00::/8", "192.168.0.0/24"],
            info.GetProperty("allowedNetworks").EnumerateArray().Select(n => n.GetString()!).ToArray());
        Assert.NotNull(info.GetProperty("secretExpiresAt").GetString());
    }
}
