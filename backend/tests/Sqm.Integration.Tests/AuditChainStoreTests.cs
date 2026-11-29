using Microsoft.Extensions.Options;
using Npgsql;
using Sqm.Application.Audit;
using Sqm.Application.Identity;
using Sqm.Infrastructure.Audit;
using Sqm.Infrastructure.DataImport;

namespace Sqm.Integration.Tests;

/// <summary>
/// The audit chain against a real database (ADR-028): sealed in order, every change and removal found.
/// </summary>
/// <remarks>
/// <para>
/// These run against the development database, whose real audit trail is sealed here under the test
/// key - the same 32 zero bytes the identity tests use, so every run's seals check out on the next.
/// </para>
/// <para>
/// <b>Nothing is tampered with for real.</b> Each change or removal is made as the owner inside a
/// transaction, the chain is walked inside that same transaction, and the transaction is rolled back:
/// a test that committed one would leave the shared trail broken for every later run.
/// </para>
/// </remarks>
[Collection("AuditChain")]
public sealed class AuditChainStoreTests : IClassFixture<IdentityFixture>
{
    private static readonly byte[] Key = AuditChain.DeriveKey(Convert.ToBase64String(new byte[32]))!;
    private static readonly string KeyId = AuditChain.KeyId(Key);

    private static string OwnerConnection =>
        Environment.GetEnvironmentVariable("SQM_TEST_POSTGRES")
        ?? "Host=localhost;Port=15432;Database=sqm;Username=sqm;Password=sqm_dev;Timeout=3";

    private readonly IdentityFixture _fixture;

    public AuditChainStoreTests(IdentityFixture fixture) => _fixture = fixture;

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private PostgresAuditChainStore Store() => new(
        _fixture.DataSource,
        Options.Create(new PostgresOptions { ConnectionString = IdentityFixture.ConnectionString, CommandTimeoutSeconds = 120 }));

    private void SkipWithoutDatabase()
    {
        if (!_fixture.IsAvailable)
        {
            Assert.Skip(_fixture.UnavailableReason ?? "no database");
        }
    }

    /// <summary>
    /// Writes one entry of its own, and one after it so that its seal is never the newest, seals
    /// everything waiting, and returns the first entry's seal.
    /// </summary>
    private async Task<(long EntryId, long Seq)> SealedEntryAsync()
    {
        var marker = "audit-chain-test-" + Guid.NewGuid().ToString("N");

        foreach (var which in new[] { marker, marker + "-next" })
        {
            await _fixture.Audit.WriteAsync(new AuditEntry(
                ActorName: "tests",
                Action: "test.audit_chain",
                Category: AuditCategory.System,
                Outcome: AuditOutcome.Success,
                CorrelationId: which,
                Detail: new Dictionary<string, object?> { ["marker"] = which }), Ct);
        }

        var entryId = await _fixture.ScalarAsync<long>(
            "SELECT id FROM audit.event WHERE correlation_id = @marker", ("marker", marker));

        var store = Store();
        while ((await store.SealPendingAsync(Key, KeyId, everything: true, 2000, Ct))?.Count == 2000)
        {
        }

        var seq = await _fixture.ScalarAsync<long>(
            "SELECT seq FROM audit.seal WHERE source = 'event' AND entry_id = @id", ("id", entryId));

        Assert.True(seq > 0, "the new entry was not sealed");
        return (entryId, seq);
    }

    /// <summary>Changes the database as the owner, walks the chain in the same transaction, rolls back.</summary>
    private async Task<AuditIntegrity> WalkAfterAsync(string sql, params (string Name, object Value)[] parameters)
    {
        await using var connection = new NpgsqlConnection(OwnerConnection);
        await connection.OpenAsync(Ct);
        await using var transaction = await connection.BeginTransactionAsync(Ct);

        await using (var change = new NpgsqlCommand(sql, connection, transaction))
        {
            foreach (var (name, value) in parameters)
            {
                change.Parameters.AddWithValue(name, value);
            }

            Assert.True(await change.ExecuteNonQueryAsync(Ct) > 0, "the change touched nothing");
        }

        var result = await Store().WalkAsync(connection, transaction, Key, KeyId, highestSeen: 0, Ct);

        await transaction.RollbackAsync(Ct);
        return result;
    }

    // ======================================================================= sealing

    [Fact]
    public async Task Every_entry_is_sealed_in_order_and_the_chain_checks_out()
    {
        SkipWithoutDatabase();
        var (_, seq) = await SealedEntryAsync();

        var result = await Store().VerifyAsync(Key, KeyId, highestSeen: seq, Ct);

        Assert.Equal(AuditIntegrityStatus.Intact, result.Status);
        Assert.True(result.Sealed >= seq);
        Assert.Null(result.FirstBrokenSeq);

        var gaps = await _fixture.ScalarAsync<long>(
            "SELECT count(*) FROM (SELECT seq - lag(seq) OVER (ORDER BY seq) AS step FROM audit.seal) s WHERE step <> 1");
        Assert.Equal(0, gaps);
    }

    [Fact]
    public async Task Import_entries_are_sealed_too()
    {
        SkipWithoutDatabase();
        var marker = "audit-chain-test-" + Guid.NewGuid().ToString("N");
        await _fixture.ExecuteAsync(
            "INSERT INTO imports.import_audit (actor, action, correlation_id) VALUES ('tests', 'test.audit_chain', @marker)",
            ("marker", marker));

        await SealedEntryAsync();

        var sealedImport = await _fixture.ScalarAsync<long>("""
            SELECT count(*) FROM audit.seal s JOIN imports.import_audit a ON a.id = s.entry_id
            WHERE s.source = 'import' AND a.correlation_id = @marker
            """, ("marker", marker));
        Assert.Equal(1, sealedImport);
    }

    [Fact]
    public async Task An_entry_dated_before_yesterday_waits_for_the_full_sweep_and_is_sealed_by_it()
    {
        SkipWithoutDatabase();

        // Rows become visible in commit order: one written by a transaction that began long ago carries
        // that old time. The routine round looks at the last day; the hourly sweep at everything.
        var marker = "audit-chain-old-" + Guid.NewGuid().ToString("N");
        await _fixture.ExecuteAsync(
            "INSERT INTO audit.event (occurred_at, actor_name, action, category, outcome, correlation_id) "
            + "VALUES (now() - interval '3 days', 'tests', 'test.audit_chain', 'system', 'success', @marker)",
            ("marker", marker));
        await SealedEntryAsync();

        var countSealed = () => _fixture.ScalarAsync<long>("""
            SELECT count(*) FROM audit.seal s JOIN audit.event e ON e.id = s.entry_id
            WHERE s.source = 'event' AND e.correlation_id = @marker
            """, ("marker", marker));

        // SealedEntryAsync sweeps everything, so it is sealed - and a routine round alone would not have.
        Assert.Equal(1, await countSealed());

        var marker2 = "audit-chain-old-" + Guid.NewGuid().ToString("N");
        await _fixture.ExecuteAsync(
            "INSERT INTO audit.event (occurred_at, actor_name, action, category, outcome, correlation_id) "
            + "VALUES (now() - interval '3 days', 'tests', 'test.audit_chain', 'system', 'success', @marker)",
            ("marker", marker2));

        var store = Store();
        while ((await store.SealPendingAsync(Key, KeyId, everything: false, 2000, Ct))?.Count == 2000)
        {
        }

        var routine = await _fixture.ScalarAsync<long>("""
            SELECT count(*) FROM audit.seal s JOIN audit.event e ON e.id = s.entry_id
            WHERE s.source = 'event' AND e.correlation_id = @marker
            """, ("marker", marker2));
        Assert.Equal(0, routine);

        while ((await store.SealPendingAsync(Key, KeyId, everything: true, 2000, Ct))?.Count == 2000)
        {
        }

        var swept = await _fixture.ScalarAsync<long>("""
            SELECT count(*) FROM audit.seal s JOIN audit.event e ON e.id = s.entry_id
            WHERE s.source = 'event' AND e.correlation_id = @marker
            """, ("marker", marker2));
        Assert.Equal(1, swept);
    }

    [Fact]
    public async Task One_sealer_at_a_time()
    {
        SkipWithoutDatabase();

        await using var other = new NpgsqlConnection(IdentityFixture.ConnectionString);
        await other.OpenAsync(Ct);
        await using var holding = await other.BeginTransactionAsync(Ct);
        await using (var lockIt = new NpgsqlCommand(
            "SELECT pg_advisory_xact_lock(hashtext('quadrasense.audit.seal'))", other, holding))
        {
            await lockIt.ExecuteNonQueryAsync(Ct);
        }

        Assert.Null(await Store().SealPendingAsync(Key, KeyId, everything: true, 10, Ct));
    }

    // ======================================================================= what the check finds

    [Fact]
    public async Task A_changed_entry_no_longer_matches_its_seal()
    {
        SkipWithoutDatabase();
        var (entryId, seq) = await SealedEntryAsync();

        var result = await WalkAfterAsync(
            "UPDATE audit.event SET actor_name = 'someone else' WHERE id = @id", ("id", entryId));

        Assert.Equal(AuditIntegrityStatus.Broken, result.Status);
        Assert.Equal(seq, result.FirstBrokenSeq);
        Assert.Contains("no longer matches", result.Problem, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_changed_detail_no_longer_matches_its_seal()
    {
        SkipWithoutDatabase();
        var (entryId, seq) = await SealedEntryAsync();

        var result = await WalkAfterAsync(
            "UPDATE audit.event SET detail = detail || '{\"note\": \"added later\"}' WHERE id = @id", ("id", entryId));

        Assert.Equal(seq, result.FirstBrokenSeq);
    }

    [Fact]
    public async Task A_removed_entry_leaves_its_seal_with_nothing_to_match()
    {
        SkipWithoutDatabase();
        var (entryId, seq) = await SealedEntryAsync();

        var result = await WalkAfterAsync("DELETE FROM audit.event WHERE id = @id", ("id", entryId));

        Assert.Equal(seq, result.FirstBrokenSeq);
        Assert.Contains("is gone", result.Problem, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_removed_seal_leaves_a_gap()
    {
        SkipWithoutDatabase();
        var (_, seq) = await SealedEntryAsync();

        var result = await WalkAfterAsync("DELETE FROM audit.seal WHERE seq = @seq", ("seq", seq));

        Assert.Equal(seq, result.FirstBrokenSeq);
        Assert.Contains("is missing", result.Problem, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_forged_seal_does_not_match()
    {
        SkipWithoutDatabase();
        var (_, seq) = await SealedEntryAsync();

        var result = await WalkAfterAsync(
            "UPDATE audit.seal SET mac = @mac WHERE seq = @seq", ("mac", new byte[32]), ("seq", seq));

        Assert.Equal(seq, result.FirstBrokenSeq);
    }

    [Fact]
    public async Task The_newest_entries_removed_with_their_seals_are_noticed_by_a_process_that_saw_them()
    {
        SkipWithoutDatabase();
        var (_, seq) = await SealedEntryAsync();
        var sealedThrough = await _fixture.ScalarAsync<long>("SELECT max(seq) FROM audit.seal");

        var result = await Store().VerifyAsync(Key, KeyId, highestSeen: sealedThrough + 3, Ct);

        Assert.Equal(AuditIntegrityStatus.Broken, result.Status);
        Assert.Equal(sealedThrough + 1, result.FirstBrokenSeq);
        Assert.True(seq <= sealedThrough);

        // Recorded, as every check is: put the record right for whatever reads the latest.
        await Store().VerifyAsync(Key, KeyId, highestSeen: 0, Ct);
    }

    [Fact]
    public async Task A_server_with_another_key_says_what_it_cannot_check_and_breaks_nothing()
    {
        SkipWithoutDatabase();
        await SealedEntryAsync();

        var otherKey = AuditChain.DeriveKey(Convert.ToBase64String(Enumerable.Repeat((byte)7, 32).ToArray()))!;
        var result = await Store().VerifyAsync(otherKey, AuditChain.KeyId(otherKey), 0, Ct);

        Assert.Equal(AuditIntegrityStatus.Intact, result.Status);
        Assert.True(result.Unverifiable > 0);

        await Store().VerifyAsync(Key, KeyId, highestSeen: 0, Ct);
    }

    // ======================================================================= the grant

    [Fact]
    public async Task The_application_can_neither_change_nor_remove_a_seal()
    {
        SkipWithoutDatabase();
        var (_, seq) = await SealedEntryAsync();

        foreach (var sql in new[]
        {
            "UPDATE audit.seal SET key_id = 'x' WHERE seq = @seq",
            "DELETE FROM audit.seal WHERE seq = @seq",
        })
        {
            var refused = await Assert.ThrowsAsync<PostgresException>(
                () => _fixture.ExecuteAsync(sql, ("seq", seq)));
            Assert.Equal(PostgresErrorCodes.InsufficientPrivilege, refused.SqlState);
        }
    }

    // ======================================================================= the SIEM's cursor

    [Fact]
    public async Task The_cursor_moves_only_once_a_batch_was_sent()
    {
        SkipWithoutDatabase();
        await SealedEntryAsync();
        var store = Store();
        var before = (await store.ExportStateAsync(Ct)).SentThrough;

        await Assert.ThrowsAsync<IOException>(() => store.ExportNextAsync(
            5, (_, _) => throw new IOException("the collector hung up"), Ct));
        await store.RecordExportFailureAsync("the collector hung up", Ct);

        var failing = await store.ExportStateAsync(Ct);
        Assert.Equal(before, failing.SentThrough);
        Assert.NotNull(failing.FailingSince);

        IReadOnlyList<SealedAuditEntry> delivered = [];
        var sent = await store.ExportNextAsync(5, (batch, _) =>
        {
            delivered = batch;
            return Task.CompletedTask;
        }, Ct);

        var after = await store.ExportStateAsync(Ct);
        Assert.Equal(sent, delivered.Count);
        Assert.Equal(before + 1, delivered[0].Seq);
        Assert.Equal(delivered[^1].Seq, after.SentThrough);
        Assert.Null(after.FailingSince);
    }

    [Fact]
    public async Task An_administrator_can_send_everything_again_from_an_entry_and_it_is_audited()
    {
        SkipWithoutDatabase();
        await SealedEntryAsync();
        var store = Store();

        var from = await store.ResendFromAsync(3, "tests", IdentityFixture.Context, Ct);

        Assert.Equal(3, from);
        Assert.Equal(2, (await store.ExportStateAsync(Ct)).SentThrough);

        var audited = await _fixture.ScalarAsync<string>(
            "SELECT detail->>'fromSeq' FROM audit.event WHERE action = 'audit.export.resend' ORDER BY id DESC LIMIT 1");
        Assert.Equal("3", audited);
    }
}
