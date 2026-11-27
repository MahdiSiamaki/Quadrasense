using System.Security.Cryptography;
using Sqm.Application.DataImport;
using Sqm.Ingestion.Processing;
using Sqm.Synthetic;

namespace Sqm.Ingestion.Tests;

/// <summary>
/// The synthetic estate for a test bed (ADR-031): its files read by the import's own checks, as a delivery
/// would be, and nothing in them that could be a real subscriber.
/// </summary>
public sealed class SyntheticEstateTests : IDisposable
{
    private readonly string _directory = Path.Combine(Path.GetTempPath(), "sqm-synthetic-" + Guid.NewGuid().ToString("N"));

    public void Dispose()
    {
        if (Directory.Exists(_directory))
        {
            Directory.Delete(_directory, recursive: true);
        }
    }

    private SyntheticOutput Write(int seed = 7, string? into = null) => SyntheticEstate.Write(
        into ?? _directory, new SyntheticOptions(Subscribers: 3_000, Days: 6, Start: new DateOnly(2026, 3, 1), Seed: seed));

    private static IEnumerable<string[]> Rows(string file) =>
        File.ReadLines(file).Skip(1).Select(line => line.Split(','));

    [Fact]
    public void Every_row_of_every_daily_file_is_one_the_import_accepts_and_none_it_rejects()
    {
        var written = Write();
        var verdicts = new Dictionary<RowVerdict, int>();

        foreach (var file in written.DailyFiles)
        {
            Assert.Equal(SqmRowValidator.ExpectedColumns, File.ReadLines(file).First().Split(','));

            foreach (var line in File.ReadLines(file).Skip(1))
            {
                var verdict = SqmRowValidator.Validate(line, []);
                verdicts[verdict] = verdicts.GetValueOrDefault(verdict) + 1;
            }
        }

        Assert.False(verdicts.ContainsKey(RowVerdict.Reject));
        Assert.True(verdicts[RowVerdict.Accept] > 3_000);

        // The odd IMEIs a real delivery carries, kept with a warning, a handful in a thousand.
        Assert.InRange(verdicts.GetValueOrDefault(RowVerdict.Warn), 1, verdicts[RowVerdict.Accept] / 100);
    }

    [Fact]
    public async Task The_tac_catalogue_is_a_well_formed_export_with_no_tac_twice()
    {
        var written = Write();

        await using var file = File.OpenRead(written.TacFile);
        var scan = await TacFileScanner.ScanAsync(file, null, CancellationToken.None);

        Assert.Equal(26, scan.HeaderFields);
        Assert.Equal(0, scan.MalformedRecords);
        Assert.Equal(0, scan.RepeatedRecords);
        Assert.Equal(0, scan.NonNumericTacs);
        Assert.True(scan.DistinctTacs >= 40);
    }

    [Fact]
    public void Every_file_carries_its_business_date_in_its_name()
    {
        var written = Write();

        Assert.Equal(
            Enumerable.Range(0, 6).Select(d => new DateOnly(2026, 3, 1).AddDays(d)),
            written.DailyFiles.Select(f => FileNameDate.ExactOf(Path.GetFileName(f))!.Value));
    }

    [Fact]
    public void Nothing_in_it_could_be_a_real_subscriber()
    {
        var written = Write();
        var catalogue = File.ReadLines(written.TacFile).Skip(1).Select(l => l[..8]).ToHashSet(StringComparer.Ordinal);

        foreach (var row in written.DailyFiles.SelectMany(Rows))
        {
            // MCC 001, MNC 01: ITU's test network, written out here so the generator cannot move it.
            Assert.StartsWith("00101", row[1], StringComparison.Ordinal);
            Assert.StartsWith("98990", row[0], StringComparison.Ordinal);

            if (row[2] != SyntheticEstate.UnknownImei)
            {
                Assert.Contains(row[2][..8], catalogue);
            }
        }
    }

    [Fact]
    public void Dual_sim_handsets_pair_their_imeis_both_ways_the_estate_does()
    {
        var written = Write();
        var initial = Rows(written.DailyFiles[0]).Select(r => r[2]).Where(i => i.Length == 14).ToHashSet(StringComparer.Ordinal);

        // Serial + 1 within one TAC (Xiaomi's way), and a twin TAC +100 with the same serial (Samsung's).
        var serialPairs = initial.Count(i => initial.Contains(i[..8] + (long.Parse(i[8..], System.Globalization.CultureInfo.InvariantCulture) + 1).ToString("D6", System.Globalization.CultureInfo.InvariantCulture)));
        var twinPairs = initial.Count(i => initial.Contains((long.Parse(i[..8], System.Globalization.CultureInfo.InvariantCulture) + 100).ToString("D8", System.Globalization.CultureInfo.InvariantCulture) + i[8..]));

        Assert.True(serialPairs > 0, "no serial + 1 pair");
        Assert.True(twinPairs > 0, "no twin-TAC pair");
    }

    [Fact]
    public void Each_day_after_the_first_both_ends_and_begins_bindings()
    {
        var written = Write();

        foreach (var file in written.DailyFiles.Skip(1))
        {
            var labels = Rows(file).Select(r => r[3]).ToList();
            Assert.Contains("add", labels);
            Assert.Contains("remove", labels);
        }

        Assert.DoesNotContain("remove", Rows(written.DailyFiles[0]).Select(r => r[3]));
    }

    [Fact]
    public void The_same_seed_writes_the_same_bytes_and_another_seed_does_not()
    {
        var again = Path.Combine(_directory, "again");
        var other = Path.Combine(_directory, "other");
        var first = Write(seed: 7, into: Path.Combine(_directory, "first"));
        var second = Write(seed: 7, into: again);
        var third = Write(seed: 8, into: other);

        static string Hash(SyntheticOutput o) => Convert.ToHexString(SHA256.HashData(
            o.DailyFiles.Prepend(o.TacFile).SelectMany(File.ReadAllBytes).ToArray()));

        Assert.Equal(Hash(first), Hash(second));
        Assert.NotEqual(Hash(first), Hash(third));
    }
}
