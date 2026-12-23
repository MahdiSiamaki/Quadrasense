using Sqm.Domain.Quality;

namespace Sqm.Domain.Tests;

/// <summary>A whole file is judged against the files just before it, and only when there are enough of them.</summary>
public sealed class FileRulesTests
{
    private static readonly DateOnly First = new(2026, 7, 1);

    /// <summary>An ordinary file: 7 million rows, half of them additions, five malformed IMEIs in ten thousand.</summary>
    private static FileFigures File(
        int day, long rows = 7_000_000, double added = 0.51, double noHandset = 0.00004, double malformed = 0.0005,
        long simChanges = 20_000, long handsetChanges = 900_000) =>
        new(First.AddDays(day), rows, (long)(rows * added), (long)(rows * noHandset), (long)(rows * malformed),
            simChanges, handsetChanges);

    /// <summary>A month of them, each a little different from the last.</summary>
    private static List<FileFigures> Month(int files = 28) =>
        [.. Enumerable.Range(0, files).Select(i => File(i, rows: 7_000_000 + (i % 7 * 50_000), added: 0.505 + (i % 5 * 0.002)))];

    private static FileMeasureDay Newest(IReadOnlyList<FileFigures> before, FileFigures file, FileMeasure measure) =>
        FileRules.Judge([.. before, file], measure)[^1];

    [Fact]
    public void An_ordinary_file_is_in_line_with_the_28_before_it_on_every_measure()
    {
        foreach (var measure in FileRules.Measures)
        {
            var day = Newest(Month(), File(28), measure);

            Assert.NotNull(day.Usual);
            Assert.False(day.Flagged, measure.ToString());
        }
    }

    [Theory]
    [InlineData(13_500_000, true)]
    [InlineData(8_000_000, false)]
    [InlineData(6_000_000, false)]
    [InlineData(1_000_000, true)]
    public void Rows_far_from_the_usual_are_flagged_on_either_side(long rows, bool flagged) =>
        Assert.Equal(flagged, Newest(Month(), File(28, rows: rows), FileMeasure.Rows).Flagged);

    [Fact]
    public void Each_measure_is_judged_by_its_own_figures()
    {
        var burst = File(28, simChanges: 150_000);

        Assert.True(Newest(Month(), burst, FileMeasure.SimChanges).Flagged);
        Assert.False(Newest(Month(), burst, FileMeasure.HandsetChanges).Flagged);
        Assert.False(Newest(Month(), burst, FileMeasure.Rows).Flagged);
        Assert.Equal(150_000, Newest(Month(), burst, FileMeasure.SimChanges).Value);
    }

    [Fact]
    public void One_strange_file_among_the_28_does_not_hide_the_next_one()
    {
        // A mean and a deviation would: 60 million rows among them lifts both past the file after it.
        var before = Month();
        before[10] = File(10, rows: 60_000_000);

        Assert.True(Newest(before, File(28, rows: 13_500_000), FileMeasure.Rows).Flagged);
    }

    [Fact]
    public void A_file_is_measured_and_not_judged_until_two_weeks_came_before_it()
    {
        var days = FileRules.Judge(Month(15), FileMeasure.Rows);

        Assert.All(days.Take(14), d => Assert.Equal((null, null, null, false), (d.Usual, d.Low, d.High, d.Flagged)));
        Assert.Equal(7_150_000, days[14].Usual);
    }

    [Fact]
    public void Files_that_agree_to_a_row_still_leave_room_around_them()
    {
        // Their distance from the middle is zero, and a rule of no distance would flag the next file for a row.
        List<FileFigures> same = [.. Enumerable.Range(0, 28).Select(i => File(i))];
        var day = Newest(same, File(28, rows: 7_100_000), FileMeasure.Rows);

        Assert.Equal((7_000_000, 5_880_000, 8_120_000), (day.Usual, day.Low, day.High));
        Assert.False(day.Flagged);
    }

    [Fact]
    public void An_ordinary_file_passes_the_gate_with_everything_it_was_compared_on()
    {
        var findings = FileRules.AtTheGate(File(28), Month());

        Assert.Equal(
            [GateMeasure.Rows, GateMeasure.AddedShare, GateMeasure.NoHandsetShare, GateMeasure.MalformedShare],
            findings.Select(f => f.Measure));
        Assert.All(findings, f => Assert.False(f.Out, f.Measure.ToString()));
    }

    /// <summary>25 August 2026 as it came: a tenth of the rows with an IMEI cut to eight digits.</summary>
    [Fact]
    public void The_twenty_fifth_of_august_is_stopped_for_its_malformed_IMEIs_and_nothing_else()
    {
        var stopped = Assert.Single(FileRules.AtTheGate(File(28, malformed: 0.099), Month()), f => f.Out);

        Assert.Equal(GateMeasure.MalformedShare, stopped.Measure);
        Assert.Equal(0.099, stopped.Value, 3);
        Assert.Null(stopped.Low);
    }

    [Theory]
    // Half the usual rows and more is a day, however quiet; fewer is not a whole one. More rows never stop a file.
    [InlineData(3_600_000, 0.51, 0.0005, 0.00004, false)]
    [InlineData(3_500_000, 0.51, 0.0005, 0.00004, true)]
    [InlineData(20_000_000, 0.51, 0.0005, 0.00004, false)]
    // Additions, on either side.
    [InlineData(7_000_000, 0.45, 0.0005, 0.00004, false)]
    [InlineData(7_000_000, 0.35, 0.0005, 0.00004, true)]
    [InlineData(7_000_000, 0.65, 0.0005, 0.00004, true)]
    // 2 May, 30 July: far above the usual share, and still too few rows to stop a day over.
    [InlineData(7_000_000, 0.51, 0.048, 0.00004, false)]
    [InlineData(7_000_000, 0.51, 0.0005, 0.0021, false)]
    [InlineData(7_000_000, 0.51, 0.0005, 0.1, true)]
    public void The_gate_stops_a_short_file_and_a_share_far_from_the_usual(
        long rows, double added, double malformed, double noHandset, bool held) =>
        Assert.Equal(held, FileRules
            .AtTheGate(File(28, rows, added, noHandset, malformed), Month())
            .Any(f => f.Out));

    [Fact]
    public void A_late_day_is_compared_with_the_files_before_it_and_not_after()
    {
        // A short file for the 20th day: the days after it are already in, and are no guide to it.
        var later = Enumerable.Range(21, 28).Select(i => File(i, rows: 3_000_000));

        Assert.Contains(FileRules.AtTheGate(File(20, rows: 3_000_000), [.. Month(20), .. later]), f => f.Out);
    }

    [Fact]
    public void Nothing_is_stopped_while_fewer_than_a_week_of_files_came_before()
    {
        Assert.Empty(FileRules.AtTheGate(File(6, rows: 10), Month(6)));
        Assert.Contains(FileRules.AtTheGate(File(7, rows: 10), Month(7)), f => f.Out);
    }
}
