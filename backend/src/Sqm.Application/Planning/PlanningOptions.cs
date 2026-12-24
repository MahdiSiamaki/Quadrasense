namespace Sqm.Application.Planning;

/// <summary>The configuration section <c>Planning</c>: how the planning snapshot is computed.</summary>
public sealed class PlanningOptions
{
    /// <summary>The configuration section's name.</summary>
    public const string SectionName = "Planning";

    /// <summary>
    /// Bumped whenever what a stored measure means changes, so every run built under the old meaning
    /// becomes stale. 2: handset lifecycle (N4), analytics migration 031. 3: every number's models and
    /// the band view's figures written at publication, migration 032. 4: a phone's two IMEIs, learned per
    /// model, are one handset on a number over both their stays (ADR-037), migration 039.
    /// </summary>
    public const int DefinitionVersion = 4;

    /// <summary>
    /// 1 before ADR-020, 2 since. Raise this and DefinitionVersion together only when the same
    /// delivery would give different class counts. Adding a measure changes the fingerprint alone.
    /// </summary>
    public const int CountingMethod = 2;

    /// <summary>
    /// A new handset replaces the old one on a number when the old one leaves at most this many days
    /// after the new one arrives; a longer overlap is two devices used side by side. The product owner's
    /// decision of 2026-10-27, from the measured overlaps (analytics migration 031).
    /// </summary>
    public const int ChangeOverlapDays = 7;

    /// <summary>... or when the old one left at most this many days before the new one arrived.</summary>
    public const int ChangeGapDays = 30;

    /// <summary>A number with more handsets than this in its history is not assessed for changes.</summary>
    public const int MaxHandsetsPerNumber = 20;

    /// <summary>
    /// Above this many IMEIs over time a number's phones are not paired: 456 of 1.86 million numbers, the
    /// SIMs of test benches and SIM boxes, none of which would be assessed either way.
    /// </summary>
    public const int MaxImeisToPair = 200;

    /// <summary>
    /// A distance between two IMEIs is a model's rule when this many different phones show it. By chance,
    /// 9.8 false rules would be expected at two phones over the whole sample, and 0.0008 at three
    /// (docs/discovery/08-two-imeis-one-phone.md).
    /// </summary>
    public const int PairRulePhones = 3;

    /// <summary>
    /// How many consecutive numbers of each chunk the rules are learned from: with 32 chunks, 1.04 million
    /// numbers in use. On 1.8 million other numbers, 99.0% of the handsets GSMA gives two IMEIs, iPhones
    /// aside, were of a TAC with a rule (2026-12-22).
    /// </summary>
    public const int PairSampleNumbers = 50_000;

    /// <summary>
    /// A handset counts as a number's only if it stayed this many days (or is held now and has been for
    /// so long): 59.3% of spells were one-day sightings. The product owner's decision of 2026-10-27.
    /// </summary>
    public const int MinStayDays = 7;

    /// <summary>
    /// Key-range chunks per table. One chunk is built per idle moment of the worker, so a file that
    /// arrives waits at most for the chunk in progress.
    /// </summary>
    public int Chunks { get; set; } = 32;

    /// <summary>The server-side time limit of one chunk's statement, below the ingestion client's 30 minutes.</summary>
    public int MaxStatementSeconds { get; set; } = 1500;

    /// <summary>What is wrong with these settings, if anything.</summary>
    public IReadOnlyList<string> Problems()
    {
        var problems = new List<string>();
        if (Chunks is < 1 or > 256)
        {
            problems.Add("Planning:Chunks is between 1 and 256.");
        }

        if (MaxStatementSeconds is < 60 or > 1700)
        {
            problems.Add("Planning:MaxStatementSeconds is between 60 and 1700.");
        }

        return problems;
    }
}
