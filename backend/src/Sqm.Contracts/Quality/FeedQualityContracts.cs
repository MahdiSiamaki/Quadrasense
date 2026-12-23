namespace Sqm.Contracts.Quality;

/// <summary>Each day's file judged against the ordinary days, and what "ordinary" was.</summary>
/// <param name="Reference">The days the judgement is made against.</param>
/// <param name="Days">The requested days, oldest first.</param>
public sealed record FeedQualityResponse(FeedQualityReferenceInfo Reference, IReadOnlyList<FeedQualityDayInfo> Days);

/// <summary>The reference window and the rule applied against it.</summary>
/// <param name="From">First reference day.</param>
/// <param name="To">Last reference day.</param>
/// <param name="Days">How many reference days had been measured.</param>
/// <param name="Multiplier">A rate above this many times the reference days' median is flagged.</param>
/// <param name="MinimumRate">No rate below this is flagged, 0 to 1.</param>
public sealed record FeedQualityReferenceInfo(DateOnly From, DateOnly To, int Days, double Multiplier, double MinimumRate);

/// <summary>One day's counts and findings.</summary>
/// <param name="Date">The business date.</param>
/// <param name="Rows">Rows in the day's file.</param>
/// <param name="Sims">Distinct SIMs in it.</param>
/// <param name="UnknownDeviceRows">Rows with the 000000 sentinel.</param>
/// <param name="MalformedImeiRows">Rows whose IMEI is neither 14 digits nor the sentinel.</param>
/// <param name="UnknownTacRows">14-digit IMEIs with a TAC GSMA does not know.</param>
/// <param name="ShiftedImeiRows">Of those, IMEIs that look shifted by one digit.</param>
/// <param name="MultiNumberSims">SIMs with more than one number on the day.</param>
/// <param name="MultiNumberSimRows">Rows those SIMs carry.</param>
/// <param name="Flagged">True when any check, or a measure of the whole file, is out of line.</param>
/// <param name="Findings">Every check, flagged or not.</param>
/// <param name="Unusual">The measures of the whole file that are far from their usual value; most days, none.</param>
public sealed record FeedQualityDayInfo(
    DateOnly Date,
    long Rows,
    long Sims,
    long UnknownDeviceRows,
    long MalformedImeiRows,
    long UnknownTacRows,
    long ShiftedImeiRows,
    long MultiNumberSims,
    long MultiNumberSimRows,
    bool Flagged,
    IReadOnlyList<FeedQualityFindingInfo> Findings,
    IReadOnlyList<UnusualFileInfo> Unusual);

/// <summary>A measure of a day's whole file that is far from its usual value, above or below.</summary>
/// <param name="Measure">rows, simChanges or handsetChanges.</param>
/// <param name="Value">What the day's file measures.</param>
/// <param name="Usual">The middle value of the 28 files before it.</param>
public sealed record UnusualFileInfo(string Measure, long Value, long Usual);

/// <summary>Every whole file by each measure, beside the files before it.</summary>
/// <param name="Files">How many files each one is compared with.</param>
/// <param name="Measures">The measures.</param>
public sealed record FileMeasuresResponse(int Files, IReadOnlyList<FileMeasureInfo> Measures);

/// <summary>One measure, file by file.</summary>
/// <param name="Measure">rows, simChanges or handsetChanges.</param>
/// <param name="Days">The files, oldest first.</param>
public sealed record FileMeasureInfo(string Measure, IReadOnlyList<FileMeasureDayInfo> Days);

/// <summary>One file by one measure.</summary>
/// <param name="Date">The business date.</param>
/// <param name="Value">What it measures.</param>
/// <param name="Usual">The middle value of the files before it; null while there are too few.</param>
/// <param name="Low">Below this it is flagged.</param>
/// <param name="High">Above this it is flagged.</param>
/// <param name="Flagged">True when it is outside the range.</param>
public sealed record FileMeasureDayInfo(DateOnly Date, long Value, long? Usual, long? Low, long? High, bool Flagged);

/// <summary>One check of one day.</summary>
/// <param name="Check">ShiftedImei, MultiNumberSim, MalformedImei or UnknownDevice.</param>
/// <param name="Rate">The day's rate, 0 to 1.</param>
/// <param name="Threshold">Above this the day is flagged; null without reference days.</param>
/// <param name="ReferenceMedian">The reference days' median rate.</param>
/// <param name="Flagged">True when out of line.</param>
/// <param name="Explanation">What was measured, against what.</param>
public sealed record FeedQualityFindingInfo(
    string Check, double Rate, double? Threshold, double? ReferenceMedian, bool Flagged, string Explanation);
