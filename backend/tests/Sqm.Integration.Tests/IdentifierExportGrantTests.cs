using Microsoft.Extensions.Options;
using Sqm.Application.IdentifierExports;
using Sqm.Application.Identity;
using Sqm.Contracts.Risk;
using Sqm.Infrastructure.DataImport;
using Sqm.Infrastructure.Identity;

namespace Sqm.Integration.Tests;

/// <summary>
/// Requests for files that name somebody, under the application's own role. The rules are proven in
/// <see cref="IdentifierExportStoreTests"/>, which owns its database and so proves nothing about grants.
/// </summary>
/// <remarks>The role may not delete a request: they go with the accounts this test made and removes.</remarks>
public sealed class IdentifierExportGrantTests(IdentityFixture fixture) : IClassFixture<IdentityFixture>
{
    [Fact]
    public async Task The_application_may_keep_requests_and_decide_them()
    {
        if (!fixture.IsAvailable)
        {
            Assert.Skip(fixture.UnavailableReason ?? "no database");
        }

        var ct = TestContext.Current.CancellationToken;
        var store = new PostgresIdentifierExportStore(
            fixture.DataSource, Options.Create(new PostgresOptions { ConnectionString = IdentityFixture.ConnectionString }));
        var requester = await PersonAsync("asks", ct);
        var approver = await PersonAsync("decides", ct);

        try
        {
            var definition = new RiskExportDefinition(new RiskListRequest("HighDeviceCount30"), "2026-09-26");
            var request = await store.CreateAsync(
                new NewIdentifierExport(definition, ["imsi"], 11, "Written by a test", requester), new IdentifierExportOptions { DailyRows = 10 }, ct);
            Assert.Equal("pending", request.Status);

            var (outcome, decided) = await store.DecideAsync(request.Id, approver, approve: true, "agreed", DateTimeOffset.UtcNow.AddHours(1), ct);
            Assert.Equal((ExportDecisionOutcome.Decided, "approved"), (outcome, decided!.Status));

            await store.RecordDownloadAsync(request.Id, ct);
            Assert.Equal(0, await store.TakenTodayAsync(requester, ct));
            Assert.Equal(1, Assert.Single(await store.ListAsync(requester, 10, ct)).Downloads);
            Assert.True(await store.WithdrawAsync(request.Id, requester, ct));
        }
        finally
        {
            // The requester first: the request goes with them, and it still names who decided.
            await fixture.DeleteUserAsync(requester);
            await fixture.DeleteUserAsync(approver);
        }
    }

    private async Task<long> PersonAsync(string hint, CancellationToken ct) => await fixture.Users.CreateAsync(
        new NewUser(IdentityFixture.UniqueUsername(hint), "Test Person", null, null, null, ["viewer"], MustChangePassword: false),
        "Vx9-quiet-owl-lantern", "tests", IdentityFixture.Context, ct);
}
