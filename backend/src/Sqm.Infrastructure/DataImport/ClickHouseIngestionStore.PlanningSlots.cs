using System.Globalization;
using Sqm.Application.Planning;

namespace Sqm.Infrastructure.DataImport;

/// <summary>
/// The planning run's phones: which have both of their IMEIs in use, and by whom (analytics migration 040) -
/// what the second SIM's classes and the count of physical phones are read from.
/// </summary>
/// <remarks>
/// A number's own bindings cannot say it: the SIM in the other slot is on another number. So each handset in
/// use whose model has a rule is looked up at the place the rule puts its other IMEI, over the whole network,
/// a set of models at a time.
/// </remarks>
public sealed partial class ClickHouseIngestionStore
{
    /// <summary>
    /// More models than this in a chunk and naming each one's stretch of IMEIs costs more than it saves; it
    /// also keeps the statement well inside what an address may hold.
    /// </summary>
    private const int MaxStretches = 2_000;

    private async Task BuildSlotsAsync(PlanningRun run, int chunk, PlanningOptions options, CancellationToken ct)
    {
        foreach (var target in new[] { "planning_slot_handset", "planning_slot_stage", "planning_phone_pair" })
        {
            await ExecuteHttpAsync(
                $"ALTER TABLE {_database}.{target} DROP PARTITION ({run.RunId}, {chunk})", NoParameters, ct).ConfigureAwait(false);
        }

        var tacs = new List<string>();
        await using (var connection = CreateConnection())
        {
            await using var command = connection.CreateCommand();
            command.CommandTimeout = _options.QueryTimeoutSeconds;
            command.CommandText = $"SELECT DISTINCT arrayJoin([tac, other_tac]) AS t FROM {_database}.planning_imei_pair "
                + $"WHERE run_id = {run.RunId} AND chunk = {chunk} AND distance > 0 ORDER BY t";
            await using var reader = await command.ExecuteReaderAsync(ct).ConfigureAwait(false);
            while (await reader.ReadAsync(ct).ConfigureAwait(false))
            {
                tacs.Add(reader.GetString(0));
            }
        }

        if (tacs.Count == 0)
        {
            return;
        }

        var limits = new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["max_execution_time"] = options.MaxStatementSeconds.ToString(CultureInfo.InvariantCulture),
            ["timeout_overflow_mode"] = "throw",
        };

        await ExecuteHttpAsync(SlotHandsetSql(run, chunk, tacs), limits, ct).ConfigureAwait(false);

        // An insert left behind by a broken connection can still land after the partition was dropped, and
        // its rows would be counted as phones.
        var twice = await ScalarAsync(
            $"SELECT count() - uniqExact(imei) FROM {_database}.planning_slot_handset WHERE run_id = {run.RunId} AND chunk = {chunk}", ct).ConfigureAwait(false);
        if (twice != 0)
        {
            throw new InvalidOperationException(string.Create(CultureInfo.InvariantCulture, $"planning chunk {chunk}: {twice} handsets are in it twice"));
        }

        await ExecuteHttpAsync(SlotStageSql(run, chunk), limits, ct).ConfigureAwait(false);
        await ExecuteHttpAsync(PhonePairSql(run, chunk), limits, ct).ConfigureAwait(false);
        await ExecuteHttpAsync(
            $"ALTER TABLE {_database}.planning_slot_handset DROP PARTITION ({run.RunId}, {chunk})", NoParameters, ct).ConfigureAwait(false);
    }

    /// <summary>Once every number is classed nothing reads the stage again.</summary>
    private async Task DropSlotStageAsync(PlanningRun run, CancellationToken ct)
    {
        for (var chunk = 0; chunk < run.Chunks; chunk++)
        {
            await ExecuteHttpAsync(
                $"ALTER TABLE {_database}.planning_slot_stage DROP PARTITION ({run.RunId}, {chunk})", NoParameters, ct).ConfigureAwait(false);
        }
    }

    /// <summary>
    /// The handsets in use of the chunk's models, with who is on each. Aggregated in the table's own order,
    /// so nothing is held; the stretches only tell the server which parts of the table to read.
    /// </summary>
    private string SlotHandsetSql(PlanningRun run, int chunk, List<string> tacs)
    {
        var stretches = tacs.Count > MaxStretches
            ? "1"
            : $"indexHint({string.Join(" OR ", tacs.Select(t => $"(imei >= '{t}' AND imei < '{Next(t)}')"))})";
        return $"""
            INSERT INTO {_database}.planning_slot_handset
                (run_id, chunk, imei, first_sim, last_sim, first_number, last_number, numbers)
            SELECT {run.RunId}, {chunk}, toUInt64(imei), min(imsi), max(imsi), min(msisdn), max(msisdn), groupUniqArray(msisdn)
            FROM {_database}.binding_by_imei FINAL
            WHERE {stretches} AND active = 1 AND match(imei, '^[0-9]{"{14}"}$')
              AND tac IN (SELECT arrayJoin([tac, other_tac]) FROM {_database}.planning_imei_pair
                          WHERE run_id = {run.RunId} AND chunk = {chunk} AND distance > 0)
            GROUP BY imei
            SETTINGS optimize_aggregation_in_order = 1
            """;
    }

    /// <summary>The IMEI prefix after a TAC: 35100002 for 35100001.</summary>
    private static string Next(string tac) =>
        (long.Parse(tac, CultureInfo.InvariantCulture) + 1).ToString("D8", CultureInfo.InvariantCulture);

    /// <summary>
    /// Each handset of the chunk beside every place its other IMEI may be: one place where a rule of its TAC
    /// says which side it is on, and otherwise each distance both ways. Only into the rule's own TAC.
    /// </summary>
    private string OtherPlacesSql(PlanningRun run, int chunk) => $"""
        SELECT s.imei AS imei, s.first_sim AS first_sim, s.last_sim AS last_sim, s.first_number AS first_number,
               s.last_number AS last_number, s.numbers AS numbers, r.known AS known, toUInt64(toInt64(s.imei) + r.step) AS other
        FROM (SELECT * FROM {_database}.planning_slot_handset WHERE run_id = {run.RunId} AND chunk = {chunk}) AS s
        INNER JOIN (
            SELECT toUInt32(way.1) AS from_tac, way.2 AS step, toUInt32(way.3) AS into_tac, way.4 AS odd, side != 0 AS known,
                   if(same AND known, distance, 0) AS stretch, max(known) OVER (PARTITION BY from_tac) AS settled
            FROM (
                SELECT side, distance, tac = other_tac AS same,
                       arrayJoin([(tac, toInt64(distance), other_tac, side = 2), (other_tac, -toInt64(distance), tac, side = 1)]) AS way
                FROM {_database}.planning_imei_pair
                WHERE run_id = {run.RunId} AND chunk = {chunk} AND distance > 0
            )
        ) AS r ON r.from_tac = toUInt32(intDiv(s.imei, 1000000))
        WHERE r.known = r.settled AND (r.stretch = 0 OR intDiv(s.imei % 1000000, r.stretch) % 2 = r.odd)
          AND intDiv(toUInt64(toInt64(s.imei) + r.step), 1000000) = r.into_tac
        """;

    /// <summary>
    /// Who is on a phone with both slots ours - two different SIMs with two different numbers, one on each
    /// IMEI - and which handsets have somebody at a place that may be theirs and may be another phone's.
    /// </summary>
    private string SlotStageSql(PlanningRun run, int chunk) => $"""
        INSERT INTO {_database}.planning_slot_stage (run_id, chunk, msisdn, imei, kind)
        SELECT {run.RunId}, {chunk}, arrayJoin(h.numbers), leftPad(toString(h.imei), 14, '0'), toUInt8(if(h.known, 1, 2))
        FROM ({OtherPlacesSql(run, chunk)}) AS h
        INNER JOIN (
            SELECT imei, first_sim, last_sim, first_number, last_number
            FROM {_database}.planning_slot_handset WHERE run_id = {run.RunId} AND chunk = {chunk}
        ) AS o ON o.imei = h.other
        WHERE NOT h.known
           OR (least(h.first_sim, o.first_sim) != greatest(h.last_sim, o.last_sim)
               AND least(h.first_number, o.first_number) != greatest(h.last_number, o.last_number))
        """;

    private string PhonePairSql(PlanningRun run, int chunk) => $"""
        INSERT INTO {_database}.planning_phone_pair (run_id, chunk, tac, other_tac, phones)
        SELECT {run.RunId}, {chunk}, leftPad(toString(intDiv(imei, 1000000)), 8, '0') AS lower, leftPad(toString(intDiv(other, 1000000)), 8, '0') AS higher, count()
        FROM ({OtherPlacesSql(run, chunk)})
        WHERE known AND other > imei
          AND other IN (SELECT imei FROM {_database}.planning_slot_handset WHERE run_id = {run.RunId} AND chunk = {chunk})
        GROUP BY lower, higher
        """;

    /// <summary>
    /// What a handset's model says of its slots, before the network is asked: 2 it has a rule, so its phone
    /// has two and the other IMEI would have been found; 3 it has two by GSMA's record, or is a phone GSMA
    /// says nothing of, or is not in the catalogue; 4 it has one, or is no phone and GSMA says nothing.
    /// </summary>
    private string HandsetSlot(PlanningRun run) => $"""
        multiIf(b.tac IN (SELECT arrayJoin([tac, other_tac]) FROM {_database}.planning_imei_pair WHERE run_id = {run.RunId} AND distance > 0), 2,
                r.imeis = '1', 4,
                r.tac = '' OR r.imeis IN ('2', '3', '4') OR r.device_class IN ('Smartphone', 'Feature phone'), 3, 4)
        """;

    /// <summary>As <see cref="BreakdownSql"/>, by the slot class.</summary>
    private string SlotBreakdownSql(PlanningRun run, int chunk) => $"""
        INSERT INTO {_database}.planning_slot_breakdown (run_id, chunk, slot, tac, numbers, bindings, handsets)
        SELECT {run.RunId}, {chunk}, n.slot, s.tac, uniqState(s.msisdn), sum(s.bindings), uniqStateIf(s.imei, length(s.imei) = 14)
        FROM (
            SELECT msisdn, imei, tac, bindings FROM {_database}.planning_handset_stage
            WHERE run_id = {run.RunId} AND chunk = {chunk} AND state NOT IN (5, 6)
        ) AS s
        INNER JOIN (
            SELECT msisdn, slot FROM {_database}.planning_number WHERE run_id = {run.RunId} AND chunk = {chunk}
        ) AS n ON n.msisdn = s.msisdn
        GROUP BY n.slot, s.tac
        """;

    /// <summary>The handsets in use and the phones they are, for the trend and the dashboard: a run's rows go, these stay.</summary>
    private Task WritePhonesAsync(PlanningRun run, string date, CancellationToken ct) => ExecuteHttpAsync($"""
        INSERT INTO {_database}.planning_summary (run_id, as_of_seq, as_of_date, measure, class, reason, numbers, bindings, handsets)
        SELECT {run.RunId}, {run.AsOfSequence}, {date}, 'phones', class, 0, 0, 0, held
        FROM (
            WITH (SELECT sum(handsets) FROM {_database}.planning_device_age WHERE run_id = {run.RunId}) AS imeis,
                 (SELECT sum(phones) FROM {_database}.planning_phone_pair WHERE run_id = {run.RunId}) AS pairs
            SELECT arrayJoin([(toUInt8(1), imeis), (toUInt8(2), toUInt64(imeis - pairs))]) AS row, row.1 AS class, row.2 AS held
        )
        """, NoParameters, ct);
}
