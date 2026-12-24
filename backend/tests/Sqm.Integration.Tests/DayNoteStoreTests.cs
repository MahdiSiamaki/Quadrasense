using Sqm.Infrastructure.Identity;

namespace Sqm.Integration.Tests;

/// <summary>Notes on days (NF-17), on a database of their own.</summary>
public sealed class DayNoteStoreTests(OperationalScratch scratch) : IClassFixture<OperationalScratch>, IAsyncLifetime
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync()
    {
        scratch.SkipWithoutDatabase();
        await scratch.EmptyAsync();
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    private PostgresDayNoteStore Store() => new(scratch.DataSource);

    [Fact]
    public async Task A_note_is_signed_and_removed_only_by_whoever_wrote_it()
    {
        var sara = await scratch.PersonAsync("Sara");
        var reza = await scratch.PersonAsync("Reza");
        var second = await Store().AddAsync(new DateOnly(2026, 9, 24), "Two days sent together", sara, Ct);
        await Store().AddAsync(new DateOnly(2026, 3, 21), "آغاز تعطیلات نوروز", reza, Ct);

        var notes = await Store().ListAsync(Ct);
        Assert.Equal([(new DateOnly(2026, 3, 21), "آغاز تعطیلات نوروز", "Reza"), (new DateOnly(2026, 9, 24), "Two days sent together", "Sara")],
            notes.Select(n => (n.Day, n.Text, n.Author)));

        Assert.Null(await Store().RemoveAsync(second, reza, Ct));
        Assert.Equal(new DateOnly(2026, 9, 24), await Store().RemoveAsync(second, sara, Ct));
        Assert.Null(await Store().RemoveAsync(second, sara, Ct));
        Assert.Single(await Store().ListAsync(Ct));
    }

    [Fact]
    public async Task A_GSMA_version_is_noted_on_its_day_in_Tehran_and_the_first_one_is_not()
    {
        var job = await scratch.FileAsync(1, "COMPLETED", hoursAgo: 1);
        await scratch.ExecuteAsync("""
            INSERT INTO imports.tac_version (job_id, version_label, status, activated_at) VALUES
                (@job, 'v2026.09.01', 'SUPERSEDED', '2026-09-14 09:15:00+00'),
                (@job, 'v2026.09.16', 'SUPERSEDED', '2026-09-16 21:00:00+00'),
                (@job, 'v2026.11.24', 'ACTIVE', '2026-11-29 18:56:00+00'),
                (@job, 'v2026.12.07', 'DRAFT', NULL)
            """, new { job });

        Assert.Equal([(new DateOnly(2026, 9, 17), "v2026.09.16"), (new DateOnly(2026, 11, 29), "v2026.11.24")],
            (await Store().GetCatalogueChangesAsync(Ct)).Select(v => (v.Day, v.Version)));
    }
}
