using System.Globalization;
using Microsoft.Extensions.Logging;
using Sqm.Application.Planning;
using Sqm.Domain.Devices;
using Sqm.Infrastructure.ClickHouse;

namespace Sqm.Infrastructure.DataImport;

/// <summary>
/// The planning snapshot (analytics migration 030): per number, the 2G/3G sunset and eSIM classes of
/// its active handsets; per IoT device, the SIMs it has carried - built one key-range chunk at a time.
/// </summary>
/// <remarks>
/// <para>
/// <b>A number's class is decided by all its handsets at once</b>, from the radio profiles of
/// migration 029: one handset with LTE or 5G makes it ready; only when every handset is known and
/// 2G/3G-only is it exposed; anything in between that cannot be assessed - an unknown device, a TAC
/// the catalogue lacks, a model whose record lists no band, a shifted IMEI - makes it "not
/// assessable", with the reason, never exposed and never ready.
/// </para>
/// <para>
/// <b>Dual-SIM pairs</b> (<c>14-relationship-explorer.md</c>) settle one case: an IMEI whose own TAC
/// cannot be assessed, whose partner by the documented rule - the same TAC and a serial one apart, or
/// a TAC a hundred apart and the same serial - is active on the same number with a known profile.
/// Both are one handset's radios, so the handset takes its partner's profile. Galaxy A54's partner TAC
/// is not in the catalogue at all, which without this would leave every A54 number with both radios on
/// it "not assessable". Pairing never merges handsets in a count: handsets are IMEIs, as everywhere.
/// </para>
/// <para>
/// <b>The lifecycle does merge them.</b> There a phone's two IMEIs are one handset on a number, over both
/// their stays, by the distance learned for its model at the start of the run (ADR-037).
/// </para>
/// <para>
/// <b>Twice per chunk over the same range</b> of current state: once to classify each number, once to
/// count who holds which model under that class. Classifying needs every handset of a number together;
/// the breakdown needs each binding beside its number's class.
/// </para>
/// </remarks>
public sealed partial class ClickHouseIngestionStore : IPlanningSnapshotStore
{
    [LoggerMessage(EventId = 3240, Level = LogLevel.Information,
        Message = "Planning snapshot run {RunId}: planned as of delivery {Sequence}, {Chunks} chunk(s) per table")]
    private partial void LogPlanningPlanned(ulong runId, int sequence, int chunks);

    [LoggerMessage(EventId = 3241, Level = LogLevel.Information,
        Message = "Planning snapshot run {RunId}: {Table} chunk {Chunk} written in {ElapsedMs} ms")]
    private partial void LogPlanningChunk(ulong runId, PlanningTable table, int chunk, long elapsedMs);

    [LoggerMessage(EventId = 3242, Level = LogLevel.Information,
        Message = "Planning snapshot run {RunId}: {Outcome}")]
    private partial void LogPlanningRun(ulong runId, string outcome);

    private static readonly string[] PlanningTables =
    [
        "planning_handset_stage", "planning_number", "planning_breakdown", "planning_iot_device",
        "planning_spell_stage", "planning_spell", "planning_change", "planning_tenure", "planning_device_age",
        "planning_number_model", "planning_imei_pair_stage", "planning_imei_pair",
        "planning_slot_handset", "planning_slot_stage", "planning_phone_pair", "planning_slot_breakdown",
    ];

    /// <inheritdoc />
    public async Task<bool> PlanningDeployedAsync(CancellationToken ct) =>
        await ScalarAsync($"EXISTS TABLE {_database}.planning_run", ct).ConfigureAwait(false) == 1
        && await ScalarAsync($"EXISTS TABLE {_database}.tac_radio_parsed", ct).ConfigureAwait(false) == 1
        && await ScalarAsync($"EXISTS TABLE {_database}.planning_tenure", ct).ConfigureAwait(false) == 1
        && await ScalarAsync($"EXISTS TABLE {_database}.planning_number_model", ct).ConfigureAwait(false) == 1
        && await ScalarAsync($"EXISTS TABLE {_database}.planning_imei_pair", ct).ConfigureAwait(false) == 1
        && await ScalarAsync($"EXISTS TABLE {_database}.planning_slot_breakdown", ct).ConfigureAwait(false) == 1;

    /// <inheritdoc />
    public async Task<PlanningInputs> ReadPlanningInputsAsync(CancellationToken ct)
    {
        var days = await GetBusinessDatesAsync(null, null, ct).ConfigureAwait(false);
        DateOnly? asOfDate = days.Count > 0 ? days[^1] : null;
        var sequence = asOfDate is { } latest
            ? await GetSequenceForDateAsync(latest, ct).ConfigureAwait(false) ?? 0
            : await GetMaxSequenceAsync(ct).ConfigureAwait(false);

        var tacVersion = (int)(await ScalarAsync(
            $"SELECT version_id FROM {_database}.tac_active FINAL ORDER BY activated_at DESC LIMIT 1", ct).ConfigureAwait(false) ?? 0);
        var parsed = await ScalarAsync(
            $"SELECT max(parser_version) FROM {_database}.tac_radio_parsed FINAL WHERE version_id = {tacVersion}", ct).ConfigureAwait(false) ?? 0;
        var pending = await ScalarAsync(
            $"SELECT countIf(state = 'pending') FROM {_database}.binding_history_day FINAL", ct).ConfigureAwait(false) ?? 0;

        var fingerprint = await ScalarUInt64Async($"""
            SELECT cityHash64(
                {sequence},
                (SELECT groupArray((data_date, state, events, updated_at))
                   FROM (SELECT data_date, state, events, updated_at FROM {_database}.binding_history_day FINAL ORDER BY data_date)),
                {tacVersion}, {parsed}, {PlanningOptions.DefinitionVersion})
            """, ct).ConfigureAwait(false);

        string? reason = null;
        if (tacVersion == 0)
        {
            reason = "no GSMA version is active";
        }
        else if (parsed != RadioProfileParser.Version)
        {
            reason = string.Create(CultureInfo.InvariantCulture, $"the radio profiles of TAC version {tacVersion} are not parsed by the current parser yet");
        }
        else if (pending > 0)
        {
            reason = string.Create(CultureInfo.InvariantCulture, $"{pending} day(s) of the binding history are still being written");
        }
        else if (await ScalarAsync(
            $"SELECT count() FROM (SELECT 1 FROM {_database}.binding_current WHERE active = 1 LIMIT 1)", ct).ConfigureAwait(false) != 1)
        {
            // A new installation: the bounds of the chunks are quantiles, and those of an empty table are no numbers.
            reason = "no binding is stored yet";
        }

        return new PlanningInputs(sequence, asOfDate, fingerprint, tacVersion, reason is null, reason);
    }

    /// <inheritdoc />
    public async Task<PlanningRun?> LatestPlanningRunAsync(string state, CancellationToken ct)
    {
        await using var connection = CreateConnection();
        await using var command = connection.CreateCommand();
        command.CommandText = $"""
            SELECT run_id, as_of_seq, as_of_date, fingerprint, tac_version_id, toString(state), chunks, done, note, updated_at
            FROM {_database}.planning_run FINAL
            WHERE state = '{state}'
            ORDER BY run_id DESC
            LIMIT 1
            """;
        command.CommandTimeout = _options.QueryTimeoutSeconds;

        await using var reader = await command.ExecuteReaderAsync(ct).ConfigureAwait(false);
        if (!await reader.ReadAsync(ct).ConfigureAwait(false))
        {
            return null;
        }

        return new PlanningRun(
            Convert.ToUInt64(reader.GetValue(0), CultureInfo.InvariantCulture),
            Convert.ToInt32(reader.GetValue(1), CultureInfo.InvariantCulture),
            reader.IsDBNull(2) ? null : DateOnly.FromDateTime(reader.GetDateTime(2)),
            Convert.ToUInt64(reader.GetValue(3), CultureInfo.InvariantCulture),
            Convert.ToInt32(reader.GetValue(4), CultureInfo.InvariantCulture),
            reader.GetString(5),
            Convert.ToInt32(reader.GetValue(6), CultureInfo.InvariantCulture),
            ((string[])reader.GetValue(7)).ToHashSet(StringComparer.Ordinal),
            reader.GetString(8),
            new DateTimeOffset(DateTime.SpecifyKind(reader.GetDateTime(9), DateTimeKind.Utc)));
    }

    /// <inheritdoc />
    public async Task<PlanningRun> PlanPlanningRunAsync(PlanningInputs inputs, PlanningOptions options, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(inputs);
        ArgumentNullException.ThrowIfNull(options);

        var chunks = options.Chunks;
        var runId = (ulong)DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        var fractions = string.Join(", ", Enumerable.Range(1, chunks - 1)
            .Select(i => ((double)i / chunks).ToString("R", CultureInfo.InvariantCulture)));

        // Integer bounds, fixed for the run, so chunks built on different idle ticks tile the key
        // space exactly (the risk snapshot found a Float64 bound kept the primary key from pruning).
        var msisdnCuts = chunks == 1 ? "[]" : await StringAsync(
            $"SELECT toString(arrayMap(x -> toUInt64(x), quantiles({fractions})(msisdn))) FROM {_database}.binding_current WHERE active = 1",
            ct).ConfigureAwait(false);
        var imeiCuts = chunks == 1 ? "[]" : await StringAsync($"""
            SELECT toString(arrayMap(x -> leftPad(toString(toUInt64(x)), 14, '0'), quantiles({fractions})(toUInt64OrZero(imei))))
            FROM {_database}.binding_by_imei
            """, ct).ConfigureAwait(false);

        // Before the run is written: a run never exists without the rules its chunks are built by.
        await LearnImeiPairsAsync(runId, msisdnCuts, options, ct).ConfigureAwait(false);

        var date = inputs.AsOfDate is { } d ? $"'{Iso(d)}'" : "NULL";
        await ExecuteHttpAsync($"""
            INSERT INTO {_database}.planning_run
                (run_id, as_of_seq, as_of_date, fingerprint, tac_version_id, parser_version, state, chunks,
                 msisdn_cuts, imei_cuts, done, note, updated_at, method)
            VALUES ({runId}, {inputs.AsOfSequence}, {date}, {inputs.Fingerprint}, {inputs.TacVersionId},
                    {RadioProfileParser.Version}, 'running', {chunks}, {msisdnCuts}, {imeiCuts}, [], '', now64(3), {PlanningOptions.CountingMethod})
            """, NoParameters, ct).ConfigureAwait(false);

        LogPlanningPlanned(runId, inputs.AsOfSequence, chunks);
        return new PlanningRun(runId, inputs.AsOfSequence, inputs.AsOfDate, inputs.Fingerprint, inputs.TacVersionId,
            "running", chunks, new HashSet<string>(StringComparer.Ordinal), string.Empty, DateTimeOffset.UtcNow);
    }

    /// <inheritdoc />
    public async Task<PlanningRun> BuildPlanningChunkAsync(
        PlanningRun run, PlanningTable table, int chunk, PlanningOptions options, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(run);
        ArgumentNullException.ThrowIfNull(options);

        var started = System.Diagnostics.Stopwatch.StartNew();
        var limits = new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["max_execution_time"] = options.MaxStatementSeconds.ToString(CultureInfo.InvariantCulture),
            ["timeout_overflow_mode"] = "throw",
            ["join_algorithm"] = "grace_hash",
            ["grace_hash_join_initial_buckets"] = "16",
            ["max_bytes_in_join"] = "300000000",
        };

        if (table == PlanningTable.Slots)
        {
            await BuildSlotsAsync(run, chunk, options, ct).ConfigureAwait(false);
        }
        else if (table == PlanningTable.Numbers)
        {
            var range = await PlanningRangeAsync(run, "msisdn_cuts", "msisdn", chunk, numeric: true, ct).ConfigureAwait(false);
            foreach (var target in new[] { "planning_handset_stage", "planning_number", "planning_breakdown", "planning_slot_breakdown", "planning_number_model" })
            {
                await ExecuteHttpAsync(
                    $"ALTER TABLE {_database}.{target} DROP PARTITION ({run.RunId}, {chunk})", NoParameters, ct).ConfigureAwait(false);
            }

            await ExecuteHttpAsync(StageSql(run, chunk, range), limits, ct).ConfigureAwait(false);
            await ExecuteHttpAsync(NumbersSql(run, chunk, range), limits, ct).ConfigureAwait(false);
            await ExecuteHttpAsync(BreakdownSql(run, chunk), limits, ct).ConfigureAwait(false);
            await ExecuteHttpAsync(SlotBreakdownSql(run, chunk), limits, ct).ConfigureAwait(false);
            await ExecuteHttpAsync(NumberModelSql(run, chunk), limits, ct).ConfigureAwait(false);

            // One part for the chunk. A narrowed list reads the index in key order, merging every part of
            // the run: with the four or five parts an insert of 4 M rows leaves (128 for the run), counting
            // the ready class narrowed to Samsung took 20 s at 323 MiB; with one part a chunk, 10 s at
            // 95 MiB. The merge costs about 1.2 s a chunk (the laptop, 2026-11-02).
            await ExecuteHttpAsync(
                $"OPTIMIZE TABLE {_database}.planning_number_model PARTITION ({run.RunId}, {chunk}) FINAL", NoParameters, ct)
                .ConfigureAwait(false);

            // Every number of the chunk, and no other, in the index of who holds which model: a list
            // narrowed from it must be the class's own numbers.
            var numbers = await ScalarAsync(
                $"SELECT count() FROM {_database}.planning_number WHERE run_id = {run.RunId} AND chunk = {chunk}", ct).ConfigureAwait(false);
            var indexed = await ScalarAsync(
                $"SELECT count() FROM (SELECT msisdn FROM {_database}.planning_number_model WHERE run_id = {run.RunId} AND chunk = {chunk} "
                + "GROUP BY msisdn) SETTINGS optimize_aggregation_in_order = 1", ct).ConfigureAwait(false);
            if (numbers != indexed)
            {
                throw new InvalidOperationException(string.Create(CultureInfo.InvariantCulture,
                    $"planning chunk {chunk}: {indexed} numbers in the model index against {numbers} in planning_number"));
            }
            await ExecuteHttpAsync(
                $"ALTER TABLE {_database}.planning_handset_stage DROP PARTITION ({run.RunId}, {chunk})", NoParameters, ct).ConfigureAwait(false);
        }
        else if (table == PlanningTable.Lifecycle)
        {
            var range = await PlanningRangeAsync(run, "msisdn_cuts", "msisdn", chunk, numeric: true, ct).ConfigureAwait(false);
            foreach (var target in new[] { "planning_spell_stage", "planning_spell", "planning_change", "planning_tenure" })
            {
                await ExecuteHttpAsync(
                    $"ALTER TABLE {_database}.{target} DROP PARTITION ({run.RunId}, {chunk})", NoParameters, ct).ConfigureAwait(false);
            }

            await ExecuteHttpAsync(SpellStageSql(run, chunk, range), limits, ct).ConfigureAwait(false);
            await ExecuteHttpAsync(SpellSql(run, chunk), limits, ct).ConfigureAwait(false);
            await ExecuteHttpAsync(
                $"ALTER TABLE {_database}.planning_spell_stage DROP PARTITION ({run.RunId}, {chunk})", NoParameters, ct).ConfigureAwait(false);
            await ExecuteHttpAsync(TenureSql(run, chunk), limits, ct).ConfigureAwait(false);
            await ExecuteHttpAsync(ChangeSql(run, chunk), limits, ct).ConfigureAwait(false);
            await ExecuteHttpAsync(
                $"ALTER TABLE {_database}.planning_spell DROP PARTITION ({run.RunId}, {chunk})", NoParameters, ct).ConfigureAwait(false);
        }
        else
        {
            var range = await PlanningRangeAsync(run, "imei_cuts", "imei", chunk, numeric: false, ct).ConfigureAwait(false);
            var target = table == PlanningTable.IotDevices ? "planning_iot_device" : "planning_device_age";
            await ExecuteHttpAsync(
                $"ALTER TABLE {_database}.{target} DROP PARTITION ({run.RunId}, {chunk})", NoParameters, ct).ConfigureAwait(false);
            await ExecuteHttpAsync(
                table == PlanningTable.IotDevices ? IotDeviceSql(run, chunk, range) : DeviceAgeSql(run, chunk, range), limits, ct).ConfigureAwait(false);
        }

        var done = new HashSet<string>(run.Done, StringComparer.Ordinal) { PlanningRun.Key(table, chunk) };
        await WritePlanningRunAsync(run, "running", done, run.Note, ct).ConfigureAwait(false);

        LogPlanningChunk(run.RunId, table, chunk, started.ElapsedMilliseconds);
        return run with { Done = done, UpdatedAt = DateTimeOffset.UtcNow };
    }

    /// <inheritdoc />
    public async Task<int> ReopenDoubledPlanningChunksAsync(PlanningRun run, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(run);

        var done = new HashSet<string>(run.Done, StringComparer.Ordinal);
        foreach (var (table, target, key) in new[]
                 {
                     (PlanningTable.Numbers, "planning_number", "msisdn"),
                     (PlanningTable.Numbers, "planning_breakdown", "(sunset, reason, esim, tac)"),
                     (PlanningTable.Numbers, "planning_slot_breakdown", "(slot, tac)"),
                     (PlanningTable.Slots, "planning_phone_pair", "(tac, other_tac)"),
                     (PlanningTable.IotDevices, "planning_iot_device", "imei"),
                     (PlanningTable.DeviceAge, "planning_device_age", "(tac, first_month)"),
                 })
        {
            for (var chunk = 0; chunk < run.Chunks; chunk++)
            {
                if (done.Contains(PlanningRun.Key(table, chunk)) &&
                    await DuplicateCountAsync(run, target, key, chunk, ct).ConfigureAwait(false) > 0)
                    done.Remove(PlanningRun.Key(table, chunk));
            }
        }

        var reopened = run.Done.Count - done.Count;
        if (reopened > 0)
        {
            await WritePlanningRunAsync(run, "running", done, run.Note, ct).ConfigureAwait(false);
            LogPlanningRun(run.RunId, "doubled chunks taken back to build again");
        }

        return reopened;
    }

    private async Task<long> DuplicateCountAsync(PlanningRun run, string table, string key, int chunk, CancellationToken ct) =>
        await ScalarAsync($"""
            SELECT count() - uniqExact({key}) FROM {_database}.{table}
            WHERE run_id = {run.RunId} AND chunk = {chunk}
            SETTINGS max_threads = 1, max_memory_usage = {_options.BoundedMemoryBytes}
            """, ct).ConfigureAwait(false) ?? throw new InvalidOperationException("Missing planning duplicate count.");

    /// <inheritdoc />
    public async Task<string?> TryPublishPlanningAsync(PlanningRun run, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(run);

        if (run.Next() is { } missing)
        {
            return $"chunk {missing.Chunk} of {missing.Table} is not written yet";
        }

        foreach (var (table, key) in new[]
                 {
                     ("planning_number", "msisdn"),
                     ("planning_iot_device", "imei"),
                     ("planning_breakdown", "(chunk, sunset, reason, esim, tac)"),
                     ("planning_slot_breakdown", "(chunk, slot, tac)"),
                     ("planning_phone_pair", "(chunk, tac, other_tac)"),
                     ("planning_device_age", "(tac, first_month, chunk)"),
                 })
        {
            // Missing chunks may legitimately be empty. Check actual IDs, not their cardinality.
            var invalid = await ScalarAsync($"""
                SELECT count() FROM {_database}.{table} WHERE run_id = {run.RunId} AND chunk >= {run.Chunks}
                """, ct).ConfigureAwait(false);
            if (invalid != 0) return $"{table} holds an unplanned chunk";

            // Global keys must also be disjoint across chunks. Aggregate rows already include
            // chunk in their key. Comparing successive non-empty ranges catches a boundary tie.
            if (key is "msisdn" or "imei")
            {
                var overlaps = await ScalarAsync($"""
                    SELECT countIf(rn > 1 AND lo <= previous) FROM (
                        SELECT row_number() OVER (ORDER BY chunk) AS rn, min({key}) AS lo,
                               lagInFrame(max({key})) OVER (ORDER BY chunk) AS previous
                        FROM {_database}.{table} WHERE run_id = {run.RunId} GROUP BY chunk)
                    SETTINGS max_threads = 1, max_memory_usage = {_options.BoundedMemoryBytes}
                    """, ct).ConfigureAwait(false);
                if (overlaps != 0) return $"{table} holds overlapping chunk ranges (possible duplicate keys)";
            }

            long duplicates = 0;
            for (var chunk = 0; chunk < run.Chunks; chunk++)
                duplicates += await DuplicateCountAsync(run, table, key, chunk, ct).ConfigureAwait(false);
            if (duplicates != 0)
                return string.Create(CultureInfo.InvariantCulture, $"{table} holds {duplicates} duplicate key(s)");
        }

        var now = await ReadPlanningInputsAsync(ct).ConfigureAwait(false);
        if (now.Fingerprint != run.Fingerprint)
        {
            return "its inputs changed while it was being built";
        }

        // The finished figures, kept beyond the run's own rows: the trend. Numbers and bindings are
        // exact - a number is in one chunk - and handsets are the merged estimate.
        var date = run.AsOfDate is { } d ? $"'{Iso(d)}'" : "NULL";
        await ExecuteHttpAsync($"""
            INSERT INTO {_database}.planning_summary (run_id, as_of_seq, as_of_date, measure, class, reason, numbers, bindings, handsets)
            SELECT {run.RunId}, {run.AsOfSequence}, {date}, n.measure, n.class, n.reason, n.numbers, n.bindings, coalesce(h.handsets, 0)
            FROM (
                SELECT 'sunset' AS measure, sunset AS class, reason, count() AS numbers, sum(bindings) AS bindings
                FROM {_database}.planning_number WHERE run_id = {run.RunId} GROUP BY sunset, reason
                UNION ALL
                SELECT 'esim', esim, 0, count(), sum(bindings)
                FROM {_database}.planning_number WHERE run_id = {run.RunId} GROUP BY esim
                UNION ALL
                SELECT 'slots', slot, 0, count(), sum(bindings)
                FROM {_database}.planning_number WHERE run_id = {run.RunId} AND slot != 0 GROUP BY slot
            ) AS n
            LEFT JOIN (
                SELECT 'sunset' AS measure, sunset AS class, reason, uniqMerge(handsets) AS handsets
                FROM {_database}.planning_breakdown WHERE run_id = {run.RunId} GROUP BY sunset, reason
                UNION ALL
                SELECT 'esim', esim, 0, uniqMerge(handsets)
                FROM {_database}.planning_breakdown WHERE run_id = {run.RunId} GROUP BY esim
                UNION ALL
                SELECT 'slots', slot, 0, uniqMerge(handsets)
                FROM {_database}.planning_slot_breakdown WHERE run_id = {run.RunId} GROUP BY slot
            ) AS h ON h.measure = n.measure AND h.class = n.class AND h.reason = n.reason
            """, NoParameters, ct).ConfigureAwait(false);

        await WritePhonesAsync(run, date, ct).ConfigureAwait(false);

        // The band view's figures, once. An optimisation, not a condition of publication: without them
        // the page reads the same figures live, more slowly.
        try
        {
            await WritePlanningFiguresAsync(run, ct).ConfigureAwait(false);
        }
        catch (Exception ex) when (ex is HttpRequestException or InvalidOperationException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            LogPlanningFiguresFailed(ex, run.RunId);
        }

        await WritePlanningRunAsync(run, "published", run.Done, "published after coverage, duplicate and input checks", ct).ConfigureAwait(false);
        await DropSlotStageAsync(run, ct).ConfigureAwait(false);
        LogPlanningRun(run.RunId, "published");
        return null;
    }

    /// <inheritdoc />
    public async Task EndPlanningRunAsync(PlanningRun run, string state, string reason, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(run);
        await WritePlanningRunAsync(run, state, run.Done, reason, ct).ConfigureAwait(false);
        LogPlanningRun(run.RunId, state + ": " + reason);
    }

    /// <inheritdoc />
    public async Task<int> DropOldPlanningRunsAsync(CancellationToken ct)
    {
        var keep = new HashSet<ulong>();
        keep.UnionWith(await IdsAsync(
            $"SELECT run_id FROM {_database}.planning_run FINAL WHERE state = 'published' ORDER BY run_id DESC LIMIT 2", ct).ConfigureAwait(false));
        keep.UnionWith(await IdsAsync(
            $"SELECT run_id FROM {_database}.planning_run FINAL WHERE state = 'running'", ct).ConfigureAwait(false));

        var dropped = 0;
        foreach (var table in PlanningTables)
        {
            var partitions = await PairsAsync($"SELECT DISTINCT run_id, chunk FROM {_database}.{table}", ct).ConfigureAwait(false);
            foreach (var (runId, chunk) in partitions.Where(p => !keep.Contains(p.RunId)))
            {
                await ExecuteHttpAsync(
                    $"ALTER TABLE {_database}.{table} DROP PARTITION ({runId}, {chunk})", NoParameters, ct).ConfigureAwait(false);
                dropped++;
            }
        }

        return dropped;
    }

    // ------------------------------------------------------------------ statements

    /// <summary>
    /// A handset's state, from its IMEI and its model's radio profile: 0-3 the profile's sunset class
    /// (0 no band listed, 1 LTE or NR, 2 LTE-M / NB-IoT only, 3 2G/3G only), 5 a shifted IMEI,
    /// 6 no other handset either (ADR-020: 000000, not 14 digits, or 14 digits no handset could carry),
    /// 7 a TAC the catalogue lacks.
    /// </summary>
    private string HandsetState(string imei, string profileTac, string sunset) => $$"""
        multiIf({{Shifted(imei)}}, 5,
                NOT match({{imei}}, '^[0-9]{14}$') OR {{AnalyticsSchema.NoHandset(imei, $"substring({imei}, 1, 8)", $"{_database}.tac")}}, 6,
                {{profileTac}} = '', 7,
                {{sunset}})
        """;

    /// <summary>
    /// A chunk's handsets: one row per (number, IMEI) of its active bindings, with the model's profile.
    /// The one read of current state a chunk makes.
    /// </summary>
    private string StageSql(PlanningRun run, int chunk, string range) => $$"""
        INSERT INTO {{_database}}.planning_handset_stage (run_id, chunk, msisdn, imei, tac, state, esim, umts, iot, slot, bindings)
        SELECT {{run.RunId}}, {{chunk}}, b.msisdn, b.imei, any(b.tac),
               toUInt8(any({{HandsetState("b.imei", "r.tac", "r.sunset")}})),
               toUInt8(any(if(r.tac = '', 2, r.esim))),
               any(r.umts),
               toUInt8(any(r.device_class = 'IoT / M2M')),
               toUInt8(any({{HandsetSlot(run)}})),
               toUInt32(count())
        FROM {{_database}}.binding_current AS b FINAL
        LEFT JOIN (
            SELECT p.tac AS tac, p.sunset AS sunset, p.esim AS esim, p.umts AS umts, p.device_class AS device_class, t.imeiQuantity AS imeis
            FROM {{_database}}.tac_radio_active AS p LEFT JOIN {{_database}}.tac AS t ON t.tac = p.tac
        ) AS r ON r.tac = b.tac
        WHERE b.active = 1 AND {{range}}
        GROUP BY b.msisdn, b.imei
        """;

    /// <summary>
    /// One row per number, from the chunk's handsets. A handset that cannot be assessed (state 0 or 7)
    /// takes the profile of its dual-SIM partner, found by a join on the number and the partner's IMEI:
    /// the same TAC and a serial one either side, or a TAC a hundred either side and the same serial.
    /// Then the number's classes follow from the whole set.
    /// <para>
    /// The slot is the best any of its handsets shows. What the network showed of a handset
    /// (<c>planning_slot_stage</c>) goes before what its model says of it.
    /// </para>
    /// <para>
    /// States 5 and 6 are rows with no handset (ADR-020), so they decide nothing while the number holds a
    /// real one: 55,426 numbers at delivery 247 were "not assessable" for a leftover 000000 beside a real
    /// handset. Only a number with nothing else keeps reason 1 or 2, and the reader leaves those out.
    /// </para>
    /// </summary>
    private string NumbersSql(PlanningRun run, int chunk, string range) => $$"""
        INSERT INTO {{_database}}.planning_number
            (run_id, chunk, msisdn, sunset, reason, esim, iot, gsm_only, handsets, bindings, paired, tacs, slot)
        SELECT
            {{run.RunId}}, {{chunk}}, msisdn,
            multiIf(has(st, 1), 1, has(st, 2), 2, hasAny(st, [0, 7]), 4, has(st, 3), 3, 4)           AS sunset,
            multiIf(sunset != 4, 0, has(st, 7), 3, has(st, 0), 4, has(st, 5), 1, 2)                  AS reason,
            multiIf(has(es, 1), 1, has(es, 2) OR empty(es), 2, 0)                                    AS esim,
            iot_any                                                                                  AS iot,
            toUInt8(sunset = 3 AND umts_any = 0)                                                     AS gsm_only,
            toUInt16(least(handset_count, 65535))                                                    AS handsets,
            toUInt16(least(binding_count, 65535))                                                    AS bindings,
            toUInt8(least(paired_count, 255))                                                        AS paired,
            if(sunset = 1, [], models)                                                               AS tacs,
            multiIf(empty(sl), 0, has(sl, 1), 1, has(sl, 2), 2, has(sl, 3), 3, 4)                    AS slot
        FROM (
            SELECT h.msisdn AS msisdn,
                   groupUniqArray(if(p.found = 1, p.state, h.state))          AS st,
                   groupUniqArrayIf(if(p.found = 1, p.esim, h.esim), h.state NOT IN (5, 6)) AS es,
                   toUInt8(max(if(p.found = 1, p.iot, h.iot)))                AS iot_any,
                   max(if(p.found = 1, p.umts, h.umts))                       AS umts_any,
                   count()                                                    AS handset_count,
                   sum(h.bindings)                                            AS binding_count,
                   countIf(p.found = 1)                                       AS paired_count,
                   groupUniqArray(64)(h.tac)                                  AS models,
                   groupUniqArrayIf(multiIf(x.kind = 1, 1, x.kind = 2, 3, h.slot), h.state NOT IN (5, 6)) AS sl
            FROM (
                SELECT msisdn, imei, tac, state, esim, umts, iot, slot, bindings
                FROM {{_database}}.planning_handset_stage WHERE run_id = {{run.RunId}} AND chunk = {{chunk}}
            ) AS h
            LEFT JOIN (
                SELECT u.msisdn AS msisdn, u.imei AS imei, toUInt8(1) AS found,
                       min(k.state) AS state, if(max(k.esim = 1) = 1, toUInt8(1), min(k.esim)) AS esim,
                       max(k.umts) AS umts, max(k.iot) AS iot
                FROM (
                    SELECT msisdn, imei,
                           arrayJoin([
                               concat(substring(imei, 1, 8), leftPad(toString(toUInt32(substring(imei, 9, 6)) + 1), 6, '0')),
                               concat(substring(imei, 1, 8), leftPad(toString(toInt64(substring(imei, 9, 6)) - 1), 6, '0')),
                               concat(leftPad(toString(toUInt32(substring(imei, 1, 8)) + 100), 8, '0'), substring(imei, 9, 6)),
                               concat(leftPad(toString(toInt64(substring(imei, 1, 8)) - 100), 8, '0'), substring(imei, 9, 6))]) AS partner
                    FROM {{_database}}.planning_handset_stage
                    WHERE run_id = {{run.RunId}} AND chunk = {{chunk}} AND state IN (0, 7)
                ) AS u
                INNER JOIN (
                    SELECT msisdn, imei, state, esim, umts, iot
                    FROM {{_database}}.planning_handset_stage
                    WHERE run_id = {{run.RunId}} AND chunk = {{chunk}} AND state IN (1, 2, 3)
                ) AS k ON k.msisdn = u.msisdn AND k.imei = u.partner
                GROUP BY u.msisdn, u.imei
            ) AS p ON p.msisdn = h.msisdn AND p.imei = h.imei
            LEFT JOIN (
                SELECT msisdn, imei, min(kind) AS kind
                FROM {{_database}}.planning_slot_stage WHERE run_id = {{run.RunId}} AND {{range}}
                GROUP BY msisdn, imei
            ) AS x ON x.msisdn = h.msisdn AND x.imei = h.imei
            GROUP BY h.msisdn
        )
        """;

    /// <summary>
    /// Who holds which model, under each number class: the breakdown by vendor, model and type. A row
    /// with no handset is no model (ADR-020).
    /// </summary>
    private string BreakdownSql(PlanningRun run, int chunk) => $"""
        INSERT INTO {_database}.planning_breakdown (run_id, chunk, sunset, reason, esim, tac, numbers, bindings, handsets)
        SELECT {run.RunId}, {chunk}, n.sunset, n.reason, n.esim, s.tac,
               uniqState(s.msisdn), sum(s.bindings), uniqStateIf(s.imei, length(s.imei) = 14)
        FROM (
            SELECT msisdn, imei, tac, bindings FROM {_database}.planning_handset_stage
            WHERE run_id = {run.RunId} AND chunk = {chunk} AND state NOT IN (5, 6)
        ) AS s
        INNER JOIN (
            SELECT msisdn, sunset, reason, esim FROM {_database}.planning_number WHERE run_id = {run.RunId} AND chunk = {chunk}
        ) AS n ON n.msisdn = s.msisdn
        GROUP BY n.sunset, n.reason, n.esim, s.tac
        """;

    /// <summary>
    /// Per IoT / M2M device: the SIMs and numbers its bindings have had, from the binding history, and
    /// those active now, from current state. Countable IMEIs only - a shifted IMEI is not a device.
    /// </summary>
    private string IotDeviceSql(PlanningRun run, int chunk, string range)
    {
        var since = (run.AsOfDate ?? new DateOnly(2026, 1, 25)).AddDays(-89);
        return $"""
            INSERT INTO {_database}.planning_iot_device
                (run_id, chunk, imei, tac, sims_ever, numbers_ever, sims_active, numbers_active, sims_90, first_date, in_dump)
            SELECT {run.RunId}, {chunk}, h.imei, substring(h.imei, 1, 8),
                   h.sims_ever, h.numbers_ever, coalesce(c.sims_active, 0), coalesce(c.numbers_active, 0),
                   h.sims_90, h.first_date, h.in_dump
            FROM (
                SELECT imei,
                       uniqExact(imsi)                        AS sims_ever,
                       uniqExact(msisdn)                      AS numbers_ever,
                       uniqExactIf(imsi, first >= '{Iso(since)}') AS sims_90,
                       min(first)                             AS first_date,
                       max(dump)                              AS in_dump
                FROM (
                    SELECT imei, msisdn, imsi, min(first_date) AS first, max(in_dump) AS dump
                    FROM {_database}.binding_history_by_imei
                    WHERE {range} AND substring(imei, 1, 8) IN (SELECT tac FROM {_database}.tac_radio_active WHERE device_class = 'IoT / M2M')
                    GROUP BY imei, msisdn, imsi
                )
                WHERE {Countable("imei")}
                GROUP BY imei
            ) AS h
            LEFT JOIN (
                SELECT imei, uniqExactIf(imsi, active = 1) AS sims_active, uniqExactIf(msisdn, active = 1) AS numbers_active
                FROM {_database}.binding_by_imei FINAL
                WHERE {range} AND substring(imei, 1, 8) IN (SELECT tac FROM {_database}.tac_radio_active WHERE device_class = 'IoT / M2M')
                GROUP BY imei
            ) AS c ON c.imei = h.imei
            """;
    }

    [LoggerMessage(EventId = 3243, Level = LogLevel.Warning,
        Message = "Planning snapshot run {RunId}: its band figures were not written; the page reads them live")]
    private partial void LogPlanningFiguresFailed(Exception exception, ulong runId);

    /// <inheritdoc />
    public async Task WritePlanningFiguresAsync(PlanningRun run, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(run);

        // The API's own statements (PlanningModelSql), run here under the worker's limits. No spill to
        // disk: an aggregation of uniq() states spilled took 3.2 GiB and 17 minutes where it took 380 MiB
        // in memory (2026-10-27).
        var settings = new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["param_seq"] = run.AsOfSequence.ToString(CultureInfo.InvariantCulture),
            ["max_bytes_before_external_group_by"] = "0",
            ["max_execution_time"] = "1500",
        };

        foreach (var part in Sqm.Infrastructure.ClickHouse.PlanningModelSql.BandFigureParts())
        {
            await ExecuteHttpAsync($"""
                INSERT INTO {_database}.planning_model_figure (run_id, view, item, numbers, bindings, handsets, written_at)
                SELECT {run.RunId}, 'bands', item, n, b, h, now64(3) FROM ({part})
                """, settings, ct).ConfigureAwait(false);
        }

        // Last: a write that stops part-way leaves no marker, and the page reads the view live rather
        // than show the parts that were written as the whole.
        await ExecuteHttpAsync($"""
            INSERT INTO {_database}.planning_model_figure (run_id, view, item, numbers, bindings, handsets, written_at)
            VALUES ({run.RunId}, 'bands', '{Sqm.Infrastructure.ClickHouse.PlanningModelSql.FiguresComplete}', 0, 0, 0, now64(3))
            """, NoParameters, ct).ConfigureAwait(false);
    }

    /// <summary>
    /// Who holds which model: one row per (number, model) of the chunk, from its stage, with the number's
    /// classes and counts - what a list narrowed by vendor, model or device type is read from.
    /// </summary>
    /// <remarks>
    /// A hash aggregation, not one in order. The stage is sorted by (msisdn, imei), so (msisdn, tac) is
    /// only partly its key, and aggregating that in order cost 486 to 560 s of CPU per chunk where the
    /// hash takes 3.8 s and 390 MiB. Same rows, same checksum: the laptop, delivery 246, 2026-11-02.
    /// </remarks>
    private string NumberModelSql(PlanningRun run, int chunk) => $"""
        INSERT INTO {_database}.planning_number_model (run_id, chunk, msisdn, tac, sunset, reason, esim, slot, handsets, bindings)
        SELECT {run.RunId}, {chunk}, s.msisdn, s.tac, n.sunset, n.reason, n.esim, n.slot, n.handsets, n.bindings
        FROM (
            SELECT msisdn, tac FROM {_database}.planning_handset_stage
            WHERE run_id = {run.RunId} AND chunk = {chunk}
            GROUP BY msisdn, tac
        ) AS s
        INNER JOIN (
            SELECT msisdn, sunset, reason, esim, slot, handsets, bindings FROM {_database}.planning_number
            WHERE run_id = {run.RunId} AND chunk = {chunk}
        ) AS n ON n.msisdn = s.msisdn
        SETTINGS optimize_aggregation_in_order = 0
        """;

    // ------------------------------------------------------------------ a phone's two IMEIs (ADR-037)

    /// <summary>
    /// Learns how far apart a model's two IMEIs are, from numbers that held exactly two IMEIs of one
    /// model: a distance that <see cref="PlanningOptions.PairRulePhones"/> different phones show is the
    /// model's rule. Read from a stretch of numbers in each chunk's range, so the whole country and every
    /// age of number is in the sample.
    /// </summary>
    /// <remarks>
    /// One statement per stretch: the same sample in one statement held more than 1 GiB (2026-12-22).
    /// </remarks>
    private async Task LearnImeiPairsAsync(ulong runId, string msisdnCuts, PlanningOptions options, CancellationToken ct)
    {
        var limits = new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["max_execution_time"] = options.MaxStatementSeconds.ToString(CultureInfo.InvariantCulture),
            ["timeout_overflow_mode"] = "throw",
        };

        var cuts = msisdnCuts.Trim('[', ']').Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries)
            .Select(c => ulong.Parse(c, CultureInfo.InvariantCulture)).ToArray();

        // The first chunk has no lower bound, and its first numbers are test entries: its stretch is its last.
        const ulong Stretch = PlanningOptions.PairSampleNumbers;
        var ranges = cuts.Length == 0
            ? ["1"]
            : cuts.Select(c => (From: c, To: c + Stretch))
                .Prepend((From: cuts[0] > Stretch ? cuts[0] - Stretch : 0, To: cuts[0]))
                .Select(r => string.Create(CultureInfo.InvariantCulture, $"h.msisdn >= {r.From} AND h.msisdn < {r.To}"))
                .ToArray();

        for (var chunk = 0; chunk < ranges.Length; chunk++)
        {
            await ExecuteHttpAsync(PairEvidenceSql(runId, chunk, ranges[chunk]), limits, ct).ConfigureAwait(false);
        }

        await WritePairRulesAsync(runId, options, ct).ConfigureAwait(false);

        for (var chunk = 0; chunk < ranges.Length; chunk++)
        {
            await ExecuteHttpAsync(
                $"ALTER TABLE {_database}.planning_imei_pair_stage DROP PARTITION ({runId}, {chunk})", NoParameters, ct).ConfigureAwait(false);
        }
    }

    /// <summary>
    /// The two IMEIs of every number of the range that held exactly two of one model, at any time. Only
    /// models that may have two: GSMA's record says so, or says nothing and the device is a phone. Among
    /// dongles and routers, which it says nothing of either, serials next to each other are as often two
    /// devices from one carton.
    /// </summary>
    private string PairEvidenceSql(ulong runId, int chunk, string range) => $$"""
        INSERT INTO {{_database}}.planning_imei_pair_stage (run_id, chunk, low, high)
        SELECT {{runId}}, {{chunk}}, imeis[1], imeis[2]
        FROM (
            SELECT h.msisdn, m.model, arraySort(groupUniqArray(3)(toUInt64(h.imei))) AS imeis
            FROM {{_database}}.binding_history AS h
            INNER JOIN (
                SELECT t.tac AS tac, cityHash64(upper(t.brandName), t.marketingName) AS model
                FROM {{_database}}.tac AS t
                LEFT JOIN {{_database}}.tac_radio_active AS r ON r.tac = t.tac
                WHERE t.marketingName != '' AND upper(t.brandName) != 'APPLE'
                  AND (t.imeiQuantity IN ('2', '3', '4')
                       OR (t.imeiQuantity != '1' AND r.device_class IN ('Smartphone', 'Feature phone')))
            ) AS m ON m.tac = substring(h.imei, 1, 8)
            WHERE {{range}} AND match(h.imei, '^[0-9]{14}$')
            GROUP BY h.msisdn, m.model
            HAVING length(imeis) = 2
        )
        """;

    /// <summary>
    /// The run's rules. A distance of 2 to 10 beside a next-serial rule is the next phone in the carton,
    /// not a second radio. The models with no fixed distance follow from GSMA's record.
    /// </summary>
    private async Task WritePairRulesAsync(ulong runId, PlanningOptions options, CancellationToken ct)
    {
        var learned = new List<LearnedImeiPair>();
        await using (var connection = CreateConnection())
        {
            await using var command = connection.CreateCommand();
            command.CommandTimeout = _options.QueryTimeoutSeconds;
            command.CommandText = $"""
                SELECT * FROM (
                    SELECT leftPad(toString(intDiv(low, 1000000)), 8, '0') AS tac,
                           leftPad(toString(intDiv(high, 1000000)), 8, '0') AS other_tac,
                           high - low AS distance,
                           toUInt32(uniqExact(low)) AS phones,
                           toUInt32(uniqExactIf(low, tac = other_tac AND intDiv(low % 1000000, high - low) % 2 = 1)) AS odd,
                           max(distance = 1) OVER (PARTITION BY tac) AS next_serial
                    FROM {_database}.planning_imei_pair_stage
                    WHERE run_id = {runId}
                    GROUP BY tac, other_tac, distance
                    HAVING phones >= {PlanningOptions.PairRulePhones}
                )
                WHERE NOT (distance BETWEEN 2 AND 10 AND next_serial = 1)
                ORDER BY tac, other_tac, distance
                """;
            await using var reader = await command.ExecuteReaderAsync(ct).ConfigureAwait(false);
            while (await reader.ReadAsync(ct).ConfigureAwait(false))
            {
                learned.Add(new LearnedImeiPair(
                    reader.GetString(0), reader.GetString(1), Convert.ToUInt64(reader.GetValue(2), CultureInfo.InvariantCulture),
                    Convert.ToInt64(reader.GetValue(3), CultureInfo.InvariantCulture), Convert.ToInt64(reader.GetValue(4), CultureInfo.InvariantCulture)));
            }
        }

        // A statement travels in the request's address, which has a limit: 500 rules are about 45 KB of it.
        foreach (var some in ImeiPairs.Plan(learned, options.Chunks).Chunk(500))
        {
            await ExecuteHttpAsync(
                $"INSERT INTO {_database}.planning_imei_pair (run_id, chunk, tac, other_tac, distance, phones, side) VALUES "
                + string.Join(',', some.Select(r => string.Create(CultureInfo.InvariantCulture,
                    $"({runId},{r.Chunk},'{r.Rule.Tac}','{r.Rule.OtherTac}',{r.Rule.Distance},{r.Rule.Phones},{(int)r.Side})"))),
                NoParameters, ct).ConfigureAwait(false);
        }

        await ExecuteHttpAsync($"""
            INSERT INTO {_database}.planning_imei_pair (run_id, chunk, tac, other_tac, distance, phones)
            SELECT {runId}, 0, tac, tac, 0, 0
            FROM {_database}.tac
            WHERE upper(brandName) = 'APPLE' AND imeiQuantity IN ('2', '3', '4')
            """, NoParameters, ct).ConfigureAwait(false);
    }

    // ------------------------------------------------------------------ handset lifecycle (N4)

    private const string StillHeld = "toDate('2100-01-01')";

    /// <summary>
    /// A chunk's bindings over all time, one row per binding: its first day from the binding history,
    /// its end from current state (2100-01-01 while it is active). Countable IMEIs only.
    /// </summary>
    private string SpellStageSql(PlanningRun run, int chunk, string range) => $"""
        INSERT INTO {_database}.planning_spell_stage (run_id, chunk, msisdn, imei, imsi, start, finish, dump)
        SELECT {run.RunId}, {chunk}, h.msisdn, h.imei, h.imsi, h.start,
               if(c.active = 1, {StillHeld}, c.last_change_date), h.dump
        FROM (
            SELECT msisdn, imsi, imei, min(first_date) AS start, max(in_dump) AS dump
            FROM {_database}.binding_history
            WHERE {range}
            GROUP BY msisdn, imsi, imei
        ) AS h
        INNER JOIN (
            SELECT msisdn, imsi, imei, active, last_change_date
            FROM {_database}.binding_current FINAL
            WHERE {range}
        ) AS c ON c.msisdn = h.msisdn AND c.imsi = h.imsi AND c.imei = h.imei
        WHERE {Countable("h.imei")}
        SETTINGS optimize_aggregation_in_order = 1
        """;

    /// <summary>
    /// The spells that count, one row per (number, phone): first day, last day, and whether the initial
    /// dump listed it - kept only when the phone stayed <see cref="PlanningOptions.MinStayDays"/> days.
    /// </summary>
    /// <remarks>
    /// <para>
    /// <b>A phone's two IMEIs are one phone over both their stays</b> (ADR-037): from the first day of the
    /// earlier to the last day of the later, under the lower IMEI. Setting the higher IMEI aside, as until
    /// 2026-12-22, lost its days: a SIM moved to the phone's other slot had "left" the phone.
    /// </para>
    /// <para>
    /// An IMEI is another's second where the run's rules put the two at their model's distance, and that
    /// other is not itself a second. For an iPhone, whose IMEIs are at no fixed distance, two of one TAC are
    /// one phone, taken two by two in the order the number held them. A model with no rule yet keeps the two
    /// general ones: the next serial, and a TAC a hundred higher with the same serial.
    /// </para>
    /// <para>
    /// The rules are two constant arrays looked up by <c>transform</c>, not a join: the stage is read in key
    /// order, so a number's bindings arrive together and nothing is held, which a join would undo. On one real
    /// chunk, 19.7 M bindings: 12 s and 234 MiB, against 46 s with a map per number (2026-12-22).
    /// </para>
    /// </remarks>
    private string SpellSql(PlanningRun run, int chunk)
    {
        var asOf = Iso(run.AsOfDate ?? new DateOnly(2026, 1, 25));
        return $"""
            INSERT INTO {_database}.planning_spell (run_id, chunk, msisdn, imei, start, finish, dump)
            WITH (
                -- Per TAC, how far below an IMEI of it the phone's other one is: '' nowhere, since the TAC
                -- only holds the lower ones, or GSMA gives the model one IMEI; '0' at no fixed distance.
                -- Negative where the lower IMEI has the higher serial, which puts it one TAC further down
                -- than the distance alone says.
                SELECT (groupArray(toUInt32(side)), groupArray(distances)) FROM (
                    SELECT side, arrayStringConcat(arraySort(groupUniqArrayIf(concat(
                               if(toUInt32(other_tac) - toUInt32(tac) > intDiv(distance, 1000000), '-', ''), toString(distance)),
                               side = other_tac)), ',') AS distances
                    FROM (SELECT tac, other_tac, distance, arrayJoin(arrayDistinct([tac, other_tac])) AS side
                          FROM {_database}.planning_imei_pair WHERE run_id = {run.RunId})
                    GROUP BY side
                    UNION ALL
                    SELECT tac, '' FROM {_database}.tac WHERE imeiQuantity = '1')
            ) AS rules
            SELECT {run.RunId}, {chunk}, msisdn, leftPad(toString(arrayMin(stays.3)), 14, '0'),
                   toDate(stays[1].2) AS first_day, toDate(arrayMax(stays.4)) AS last_day, arrayMax(stays.5)
            FROM (
                -- Each binding under its phone: the phone's lower IMEI, or an iPhone's TAC and its number in it.
                SELECT msisdn, arraySort(arrayMap((card, below, distance) -> (multiIf(
                               distance = '0', intDiv(card.1, 1000000) * 1000 + intDiv(nth[indexOf(iphones, card.1)] + 1, 2),
                               hasAny(below, firsts), arrayFirst(x -> has(firsts, x), below),
                               card.1), card.2, card.1, card.3, card.4), cards, belows, distances)) AS phones
                FROM (
                    SELECT msisdn, cards, distances, belows,
                           arrayFilter(x -> NOT has(seconds, x), held) AS firsts,
                           arrayDistinct(arraySort(c -> (c.2, c.1), arrayFilter((c, d) -> d = '0', cards, distances)).1) AS iphones,
                           arrayEnumerateUniq(arrayMap(i -> intDiv(i, 1000000), iphones)) AS nth
                    FROM (
                        SELECT msisdn, cards, distances, belows, held,
                               arrayFilter((i, below) -> hasAny(below, held), cards.1, belows) AS seconds
                        FROM (
                            SELECT msisdn, cards, distances, belows, arrayIntersect(cards.1, arrayFlatten(belows)) AS held
                            FROM (
                                -- Only into the rule's own TAC: the serial below 000000 is another model's.
                                SELECT msisdn, cards, distances,
                                       arrayMap((i, distance) -> arrayMap(d -> toUInt64(i - abs(d)),
                                           arrayFilter(d -> d != 0 AND intDiv(i, 1000000) - intDiv(i - abs(d), 1000000) = intDiv(abs(d), 1000000) + (d < 0),
                                               arrayMap(x -> toInt64OrZero(x), splitByChar(',', distance)))),
                                           cards.1, distances) AS belows
                                FROM (
                                    SELECT msisdn, cards,
                                           arrayMap(i -> if(many, '', transform(toUInt32(intDiv(i, 1000000)), rules.1, rules.2, '1,100000000')), cards.1) AS distances
                                    FROM (
                                        SELECT msisdn, groupArray((toUInt64(imei), toUInt16(start), toUInt16(finish), dump)) AS cards,
                                               uniqExact(imei) > {PlanningOptions.MaxImeisToPair} AS many
                                        FROM {_database}.planning_spell_stage
                                        WHERE run_id = {run.RunId} AND chunk = {chunk}
                                        GROUP BY msisdn
                                    )
                                )
                            )
                        )
                    )
                )
            )
            ARRAY JOIN arraySplit((stay, before) -> stay.1 != before, phones, arrayPushFront(arrayPopBack(phones.1), phones[1].1)) AS stays
            WHERE dateDiff('day', first_day, if(last_day = {StillHeld}, toDate('{asOf}'), last_day)) >= {PlanningOptions.MinStayDays}
            SETTINGS optimize_aggregation_in_order = 1, max_block_size = 8192
            """;
    }

    /// <summary>
    /// Each number's handset spells, and how each ended. A number with more than
    /// <see cref="PlanningOptions.MaxHandsetsPerNumber"/> handsets is not assessed. A spell's successor
    /// is the earliest later handset that arrived at most <see cref="PlanningOptions.ChangeOverlapDays"/>
    /// days before the spell ended, or at most <see cref="PlanningOptions.ChangeGapDays"/> days after.
    /// Rows: (outcome, days, cohort, from_tac, to_tac, month) - outcome 1 replaced, 2 ended with no
    /// successor, 3 still held, 4 not assessed.
    /// </summary>
    /// <remarks>
    /// Numbers are grouped in key order and the lambdas run on blocks of 1,024: each nested lambda
    /// copies the arrays it captures once per element, so a block of 65,536 numbers took 1.2 GiB on one
    /// real chunk and a block of 1,024, 92 MiB (2026-10-27).
    /// </remarks>
    private string SpellEventsSql(PlanningRun run, int chunk)
    {
        var asOf = Iso(run.AsOfDate ?? new DateOnly(2026, 1, 25));
        var spells = $"{_database}.planning_spell WHERE run_id = {run.RunId} AND chunk = {chunk}";
        return $$"""
            SELECT e.1 AS outcome, e.2 AS days, e.3 AS cohort, e.4 AS from_tac, e.5 AS to_tac, e.6 AS month
            FROM (
                SELECT arrayMap(i -> (
                           toUInt8(multiIf(kept[i].3 = {{StillHeld}}, 3, nx[i] > 0, 1, 2)),
                           toUInt16(greatest(0, least(65535, dateDiff('day', kept[i].2,
                               multiIf(kept[i].3 = {{StillHeld}}, toDate('{{asOf}}'), nx[i] > 0, kept[nx[i]].2, kept[i].3))))),
                           toUInt32(if(kept[i].4 = 1, 0, toYYYYMM(kept[i].2))),
                           kept[i].5,
                           if(nx[i] > 0, kept[nx[i]].5, ''),
                           toUInt32(if(nx[i] > 0, toYYYYMM(kept[nx[i]].2), 0))
                       ), arrayEnumerate(kept)) AS events
                FROM (
                    SELECT kept,
                           arrayMap(i -> if(kept[i].3 = {{StillHeld}}, 0,
                               arrayFirstIndex(k -> k != i AND kept[k].2 > kept[i].2
                                   AND dateDiff('day', kept[i].3, kept[k].2) BETWEEN -{{PlanningOptions.ChangeOverlapDays}} AND {{PlanningOptions.ChangeGapDays}},
                                   arrayEnumerate(kept))), arrayEnumerate(kept)) AS nx
                    FROM (
                        SELECT arraySort(x -> (x.2, x.1), groupArray((imei, start, finish, dump, substring(imei, 1, 8)))) AS kept
                        FROM {{spells}}
                        GROUP BY msisdn
                        HAVING count() <= {{PlanningOptions.MaxHandsetsPerNumber}}
                    )
                )
            )
            ARRAY JOIN events AS e
            UNION ALL
            SELECT toUInt8(4), toUInt16(0), toUInt32(0), '', '', toUInt32(0)
            FROM (SELECT msisdn FROM {{spells}} GROUP BY msisdn HAVING count() > {{PlanningOptions.MaxHandsetsPerNumber}})
            """;
    }

    /// <summary>
    /// The kind of a change from one model to another: 4 the same model (same TAC or marketing name),
    /// 1 a later GSMA allocation date, 2 an earlier one, 3 neither can be said.
    /// </summary>
    private static string ChangeKind(string fromTac, string toTac) => $"""
        multiIf({fromTac} = {toTac} OR (fi.name != '' AND fi.name = ti.name), 4,
                fi.allocated IS NULL OR ti.allocated IS NULL OR fi.allocated = ti.allocated, 3,
                ti.allocated > fi.allocated, 1, 2)
        """;

    private string ModelInfo(string alias, string tacColumn) => $"""
        LEFT JOIN (
            SELECT r.tac AS tac, coalesce(t.marketingName, '') AS name, r.allocation_date AS allocated
            FROM {_database}.tac_radio_active AS r LEFT JOIN {_database}.tac AS t ON t.tac = r.tac
        ) AS {alias} ON {alias}.tac = {tacColumn}
        """;

    /// <summary>The chunk's spells as survival data: by cohort, length and outcome (and kind, when replaced).</summary>
    private string TenureSql(PlanningRun run, int chunk) => $"""
        INSERT INTO {_database}.planning_tenure (run_id, chunk, cohort, days, outcome, kind, spells)
        SELECT {run.RunId}, {chunk}, ev.cohort, ev.days, ev.outcome,
               toUInt8(if(ev.outcome = 1, {ChangeKind("ev.from_tac", "ev.to_tac")}, 0)) AS kind, count()
        FROM ({SpellEventsSql(run, chunk)}) AS ev
        {ModelInfo("fi", "ev.from_tac")}
        {ModelInfo("ti", "ev.to_tac")}
        GROUP BY ev.cohort, ev.days, ev.outcome, kind
        SETTINGS max_block_size = 1024, optimize_aggregation_in_order = 1
        """;

    /// <summary>The chunk's changes of handset, by month and the two models.</summary>
    private string ChangeSql(PlanningRun run, int chunk) => $"""
        INSERT INTO {_database}.planning_change (run_id, chunk, month, from_tac, to_tac, kind, changes)
        SELECT {run.RunId}, {chunk}, ev.month, ev.from_tac, ev.to_tac, toUInt8({ChangeKind("ev.from_tac", "ev.to_tac")}) AS kind, count()
        FROM ({SpellEventsSql(run, chunk)}) AS ev
        {ModelInfo("fi", "ev.from_tac")}
        {ModelInfo("ti", "ev.to_tac")}
        WHERE ev.outcome = 1
        GROUP BY ev.month, ev.from_tac, ev.to_tac, kind
        SETTINGS max_block_size = 1024, optimize_aggregation_in_order = 1
        """;

    /// <summary>
    /// Handsets held now, by model and the month the network first saw them: the earliest first day of
    /// any of their bindings, 0 when the initial dump already listed one. Countable IMEIs only.
    /// </summary>
    /// <remarks>
    /// One aggregation per IMEI, in the history's key order, joined to the IMEIs active now under the
    /// worker's grace-hash budget. Grouping by binding and then by IMEI held every IMEI of the range at
    /// once, and filtering by an IN-set held 4.1 M active IMEIs: the first failed a real chunk at the
    /// 1.12 GiB limit, the second used 952 MiB; this form, 644 MiB (2026-10-28).
    /// </remarks>
    private string DeviceAgeSql(PlanningRun run, int chunk, string range) => $"""
        INSERT INTO {_database}.planning_device_age (run_id, chunk, tac, first_month, handsets)
        SELECT {run.RunId}, {chunk}, substring(h.imei, 1, 8) AS tac, toUInt32(if(h.dump = 1, 0, toYYYYMM(h.first))) AS first_month, count()
        FROM (
            SELECT imei, min(first_date) AS first, max(in_dump) AS dump
            FROM {_database}.binding_history_by_imei
            WHERE {range}
            GROUP BY imei
        ) AS h
        INNER JOIN (
            SELECT imei FROM {_database}.binding_by_imei FINAL
            WHERE {range} AND active = 1
            GROUP BY imei
        ) AS a ON a.imei = h.imei
        WHERE {Countable("h.imei")}
        GROUP BY tac, first_month
        SETTINGS optimize_aggregation_in_order = 1
        """;

    // ------------------------------------------------------------------ helpers

    private async Task<string> PlanningRangeAsync(PlanningRun run, string column, string key, int chunk, bool numeric, CancellationToken ct)
    {
        var lower = chunk == 0 ? null : await StringAsync(
            $"SELECT toString({column}[{chunk}]) FROM {_database}.planning_run FINAL WHERE run_id = {run.RunId}", ct).ConfigureAwait(false);
        var upper = chunk >= run.Chunks - 1 ? null : await StringAsync(
            $"SELECT toString({column}[{chunk + 1}]) FROM {_database}.planning_run FINAL WHERE run_id = {run.RunId}", ct).ConfigureAwait(false);

        string Literal(string v) => numeric ? v : $"'{v.Replace("'", string.Empty, StringComparison.Ordinal)}'";

        var parts = new List<string>(2);
        if (lower is not null) parts.Add($"{key} >= {Literal(lower)}");
        if (upper is not null) parts.Add($"{key} < {Literal(upper)}");
        return parts.Count == 0 ? "1" : string.Join(" AND ", parts);
    }

    private async Task WritePlanningRunAsync(PlanningRun run, string state, IReadOnlySet<string> done, string note, CancellationToken ct)
    {
        var doneList = "[" + string.Join(", ", done.Order(StringComparer.Ordinal).Select(d => $"'{d}'")) + "]";
        var safeNote = note.Replace("'", " ", StringComparison.Ordinal).Replace("\\", " ", StringComparison.Ordinal);

        await ExecuteHttpAsync($"""
            INSERT INTO {_database}.planning_run
                (run_id, as_of_seq, as_of_date, fingerprint, tac_version_id, parser_version, state, chunks,
                 msisdn_cuts, imei_cuts, done, note, updated_at, method)
            SELECT run_id, as_of_seq, as_of_date, fingerprint, tac_version_id, parser_version, '{state}', chunks,
                   msisdn_cuts, imei_cuts, {doneList}, '{safeNote}', now64(3), method
            FROM {_database}.planning_run FINAL WHERE run_id = {run.RunId}
            """, NoParameters, ct).ConfigureAwait(false);
    }
}
