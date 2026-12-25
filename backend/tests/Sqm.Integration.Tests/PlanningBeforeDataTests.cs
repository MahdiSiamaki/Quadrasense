using Sqm.Application.Planning;

namespace Sqm.Integration.Tests;

/// <summary>
/// A new installation: the schema, an empty catalogue, and no binding. Every environment on MCI's platform starts
/// like this, and until 2026-12-25 the worker tried to begin a planning run every five seconds and failed on the
/// quantiles of an empty table, with a stack trace in two logs each time.
/// </summary>
public sealed class PlanningBeforeDataTests : IAsyncLifetime
{
    private readonly PlanningScratch _scratch = new("itest_planning_empty_");

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync() => await _scratch.CreateAsync(() => Task.CompletedTask);

    public ValueTask DisposeAsync() => _scratch.DisposeAsync();

    [Fact]
    public async Task Nothing_is_planned_before_the_first_binding_is_stored()
    {
        Assert.SkipWhen(_scratch.Unavailable is not null, _scratch.Unavailable ?? "");
        await _scratch.ParseCatalogueAsync(Ct);

        var before = await _scratch.Store().ReadPlanningInputsAsync(Ct);

        Assert.False(before.Ready);
        Assert.Equal("no binding is stored yet", before.NotReadyReason);

        // The initial dump alone is enough: a run may describe a state no daily file has changed yet.
        await _scratch.QueryAsync($"INSERT INTO {_scratch.Database}.binding_current (msisdn, imsi, imei, active, last_change_seq, last_change_date) VALUES (9120000001, 432110000000001, '35000001000001', 1, 0, '2025-12-31')");

        var after = await _scratch.Store().ReadPlanningInputsAsync(Ct);

        Assert.True(after.Ready, after.NotReadyReason);
        Assert.Null(after.AsOfDate);

        var run = await _scratch.Store().PlanPlanningRunAsync(after, new PlanningOptions(), Ct);
        Assert.Equal("running", run.State);
    }
}
