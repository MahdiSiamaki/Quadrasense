namespace Sqm.Contracts.Lookup;

/// <summary>
/// What a number or a SIM is on now, and what has changed about it (IM-08 and NF-01 of the feature study).
/// </summary>
/// <remarks>
/// Part of the lookup that was made and audited anyway. As exact as the daily files: to the day, never to
/// the hour.
/// </remarks>
/// <param name="AsOf">The newest day in the data.</param>
/// <param name="Handset">The handset in use, and how sure that is.</param>
/// <param name="Swap">When the SIM and the handset last changed.</param>
public sealed record CurrentUse(DateOnly AsOf, CurrentHandset Handset, SwapCheck Swap);

/// <summary>The handset in use now.</summary>
/// <param name="Certainty">One of <see cref="CurrentUseWords"/>'s first four.</param>
/// <param name="Imeis">Its IMEIs: both, where the two are known to be one phone. Empty when none is named.</param>
/// <param name="MarketingName">GSMA's name of the model.</param>
/// <param name="Brand">GSMA's brand.</param>
/// <param name="DeviceType">GSMA's device type.</param>
/// <param name="Since">The day it came; null when it was there in the first load, or none is named.</param>
/// <param name="Active">The phones the feed has not removed, this one among them.</param>
public sealed record CurrentHandset(
    string Certainty, IReadOnlyList<string> Imeis, string? MarketingName, string? Brand, string? DeviceType, DateOnly? Since, int Active);

/// <summary>When the SIM and the handset last changed.</summary>
/// <param name="SimChanged">The day another SIM came to the number; null when none has been seen to. For a SIM: another number.</param>
/// <param name="SimSince">Since when the SIM has been on the number; null when it was there in the first load.</param>
/// <param name="HandsetChanged">The day another handset came to stay; null when none has been seen to, or none is named. One
/// tried for less than a week is not counted.</param>
/// <param name="PreviousHandset">The model before that, where only one can be meant.</param>
/// <param name="TogetherSince">Since when this SIM and this handset have been together; null when since the first load, or no handset is named.</param>
/// <param name="OwnerChange">Whether the number may have been given to somebody else: one of <see cref="CurrentUseWords"/>'s last three.</param>
/// <param name="DaysWithoutSim">The days without any SIM before the present one, where that is why.</param>
/// <param name="Recent">The SIM or the handset came within the last <paramref name="RecentDays"/> days of the data, or another one
/// did and is still there.</param>
/// <param name="RecentDays">How many days that is.</param>
public sealed record SwapCheck(
    DateOnly? SimChanged, DateOnly? SimSince, DateOnly? HandsetChanged, string? PreviousHandset, DateOnly? TogetherSince,
    string OwnerChange, int? DaysWithoutSim, bool Recent, int RecentDays);

/// <summary>The words the two cards are written from.</summary>
public static class CurrentUseWords
{
    /// <summary>The only handset still on it.</summary>
    public const string Certain = "certain";

    /// <summary>The newest of several, by a clear margin.</summary>
    public const string Likely = "likely";

    /// <summary>Several are on it and none is clearly the one in use, so none is named.</summary>
    public const string Unclear = "unclear";

    /// <summary>No handset is on it.</summary>
    public const string None = "none";

    /// <summary>No sign that the number was given to somebody else.</summary>
    public const string OwnerNone = "none";

    /// <summary>It was without a SIM for so long that it may have been.</summary>
    public const string OwnerPossible = "possible";

    /// <summary>The data cannot say.</summary>
    public const string OwnerUnknown = "unknown";
}
