using Microsoft.Extensions.Options;
using Sqm.Application.Identity;
using Sqm.Infrastructure.DataImport;
using Sqm.Infrastructure.Identity;

namespace Sqm.Integration.Tests;

/// <summary>
/// The Auditor role, the count behind the one-administrator warning, and the break-glass reset
/// (ADR-027), against a real database.
/// </summary>
public sealed class SignInHardeningTests : IClassFixture<IdentityFixture>, IAsyncLifetime
{
    private const string Password = "Vx9-quiet-owl-lantern";
    private const string NewPassword = "Zq4-amber-river-stone";

    private readonly IdentityFixture _fixture;
    private readonly List<long> _users = [];

    public SignInHardeningTests(IdentityFixture fixture) => _fixture = fixture;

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

    private async Task<(long Id, string Username)> CreateAsync(params string[] roles)
    {
        var username = IdentityFixture.UniqueUsername("hard");

        var id = await _fixture.Users.CreateAsync(
            new NewUser(username, "Test Person", null, null, null, roles, MustChangePassword: false),
            Password, "tests", IdentityFixture.Context, Ct);

        _users.Add(id);
        return (id, username);
    }

    private BreakGlassReset Reset() => new(
        _fixture.DataSource,
        Options.Create(new AuthOptions()),
        Options.Create(new PostgresOptions { ConnectionString = IdentityFixture.ConnectionString }));

    // ======================================================================= the Auditor

    [Fact]
    public async Task An_auditor_reads_every_page_and_the_log_and_changes_nothing()
    {
        SkipWithoutDatabase();
        var (id, _) = await CreateAsync("auditor");

        var granted = (await _fixture.Users.GetEffectivePermissionsAsync(id, Ct))
            .Where(p => p.IsGranted)
            .Select(p => p.Code)
            .Order(StringComparer.Ordinal)
            .ToList();

        Assert.Equal(
            [
                Permissions.AuditView, Permissions.DashboardView, Permissions.DeviceView,
                Permissions.ImportView, Permissions.PlanningView, Permissions.RiskView,
                Permissions.RoleView, Permissions.UserView,
            ],
            granted);

        // Every one of them only reads, and none of them names a subscriber.
        Assert.All(granted, code => Assert.EndsWith(".view", code, StringComparison.Ordinal));
    }

    // ======================================================================= one administrator left

    [Fact]
    public async Task Administrators_are_the_active_accounts_that_can_manage_users_and_roles()
    {
        SkipWithoutDatabase();
        var admin = await CreateAsync("administrator");
        var operatorOnly = await CreateAsync("data_operator");
        var context = IdentityFixture.Context;

        // Deactivated, an administrator is not one.
        await AssertCountChangesAsync(-1,
            () => _fixture.Users.SetActiveAsync(admin.Id, false, null, "tests", context, Ct),
            () => _fixture.Users.SetActiveAsync(admin.Id, true, null, "tests", context, Ct));

        // Denied user.manage directly, an administrator is not one: a deny beats the role.
        await AssertCountChangesAsync(-1,
            () => _fixture.Users.SetPermissionOverridesAsync(admin.Id,
                [new PermissionOverride(Permissions.UserManage, PermissionEffect.Deny, "tests")],
                "tests", context, Ct),
            () => _fixture.Users.SetPermissionOverridesAsync(admin.Id, [], "tests", context, Ct));

        // Granted both directly, a data operator is one.
        await AssertCountChangesAsync(1,
            () => _fixture.Users.SetPermissionOverridesAsync(operatorOnly.Id,
                [
                    new PermissionOverride(Permissions.UserManage, PermissionEffect.Grant, "tests"),
                    new PermissionOverride(Permissions.RoleManage, PermissionEffect.Grant, "tests"),
                ],
                "tests", context, Ct),
            () => _fixture.Users.SetPermissionOverridesAsync(operatorOnly.Id, [], "tests", context, Ct));

        // One of the two is not enough.
        await AssertCountChangesAsync(0,
            () => _fixture.Users.SetPermissionOverridesAsync(operatorOnly.Id,
                [new PermissionOverride(Permissions.UserManage, PermissionEffect.Grant, "tests")],
                "tests", context, Ct),
            () => _fixture.Users.SetPermissionOverridesAsync(operatorOnly.Id, [], "tests", context, Ct));
    }

    /// <summary>
    /// Other tests create and remove administrators at the same moment, so a change is read across
    /// until one reading sees it alone, undoing it between tries.
    /// </summary>
    private async Task AssertCountChangesAsync(int expected, Func<Task> change, Func<Task> undo)
    {
        var seen = new List<int>();

        for (var attempt = 0; attempt < 5; attempt++)
        {
            var before = await _fixture.Users.CountAdministratorsAsync(Ct);
            await change();
            var after = await _fixture.Users.CountAdministratorsAsync(Ct);
            await undo();

            if (after - before == expected)
            {
                return;
            }

            seen.Add(after - before);
        }

        Assert.Fail($"expected the count to change by {expected}; saw {string.Join(", ", seen)}");
    }

    // ======================================================================= break-glass

    [Fact]
    public async Task Break_glass_gives_a_new_password_to_change_unlocks_and_signs_out()
    {
        SkipWithoutDatabase();
        var (id, username) = await CreateAsync("administrator");
        var session = await _fixture.Sessions.CreateAsync(id, null, null, false, Ct);
        await _fixture.ExecuteAsync(
            "UPDATE auth.user_account SET failed_login_count = 9, "
            + "locked_until = now() + interval '1 hour' WHERE id = @id", ("id", id));

        var outcome = await Reset().ResetPasswordAsync(username.ToUpperInvariant(), NewPassword, Ct);

        Assert.Equal(BreakGlassOutcome.Done, outcome);
        Assert.Null(await _fixture.Sessions.ResolveAsync(session.Token, Ct));

        var signIn = await _fixture.Authenticator.AuthenticateAsync(
            username, NewPassword, IdentityFixture.Context, Ct);
        Assert.Equal(LoginStatus.Success, signIn.Status);

        var user = await _fixture.Users.GetAsync(id, Ct);
        Assert.True(user!.MustChangePassword);

        var actor = await _fixture.ScalarAsync<string>(
            "SELECT actor_name FROM audit.event WHERE action = 'user.password.reset' "
            + "AND target_id = @id ORDER BY id DESC LIMIT 1", ("id", id.ToString(System.Globalization.CultureInfo.InvariantCulture)));
        Assert.Equal(BreakGlassReset.Actor, actor);
    }

    [Fact]
    public async Task Break_glass_holds_a_new_password_to_the_policy()
    {
        SkipWithoutDatabase();
        var (_, username) = await CreateAsync();

        await Assert.ThrowsAsync<BreakGlassRefusedException>(
            () => Reset().ResetPasswordAsync(username, "short", Ct));
    }

    [Fact]
    public async Task Break_glass_names_no_account_it_cannot_find_and_wakes_no_deactivated_one()
    {
        SkipWithoutDatabase();
        var (id, username) = await CreateAsync();
        await _fixture.Users.SetActiveAsync(id, false, null, "tests", IdentityFixture.Context, Ct);

        Assert.Equal(BreakGlassOutcome.NotFound,
            await Reset().ResetTwoStepAsync("test.nobody." + Guid.NewGuid().ToString("N"), Ct));
        Assert.Equal(BreakGlassOutcome.Inactive, await Reset().ResetPasswordAsync(username, NewPassword, Ct));
        Assert.Equal(BreakGlassOutcome.Inactive, await Reset().ResetTwoStepAsync(username, Ct));
    }

    [Fact]
    public async Task Break_glass_removes_the_authenticator_and_signs_out()
    {
        SkipWithoutDatabase();
        var (id, username) = await CreateAsync();
        var session = await _fixture.Sessions.CreateAsync(id, null, null, false, Ct);
        var resolved = await _fixture.Sessions.ResolveAsync(session.Token, Ct);

        var setup = await _fixture.TwoStep.BeginSetupAsync(id, Password, IdentityFixture.Context, Ct);
        var secret = Base32Decode(setup!.Secret);
        await _fixture.TwoStep.ConfirmSetupAsync(
            id, Totp.Code(secret, Totp.StepAt(_fixture.Clock.GetUtcNow())), resolved!.SessionId,
            IdentityFixture.Context, Ct);
        Assert.True((await _fixture.TwoStep.GetStatusAsync(id, Ct)).Enabled);

        Assert.Equal(BreakGlassOutcome.Done, await Reset().ResetTwoStepAsync(username, Ct));

        Assert.False((await _fixture.TwoStep.GetStatusAsync(id, Ct)).Enabled);
        Assert.Null(await _fixture.Sessions.ResolveAsync(session.Token, Ct));

        var actor = await _fixture.ScalarAsync<string>(
            "SELECT actor_name FROM audit.event WHERE action = 'user.two_step.reset' "
            + "AND target_id = @id ORDER BY id DESC LIMIT 1", ("id", id.ToString(System.Globalization.CultureInfo.InvariantCulture)));
        Assert.Equal(BreakGlassReset.Actor, actor);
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
