namespace Sqm.Contracts.Notes;

/// <summary>The facts of a note the product makes itself.</summary>
/// <param name="Version">The GSMA version that came into use.</param>
public sealed record DayNoteFacts(string? Version = null);

/// <summary>A note on a day.</summary>
/// <param name="Id">Its id; negative for the product's own, which nobody removes.</param>
/// <param name="Day">The day.</param>
/// <param name="Kind"><c>person</c>, <c>gsmaVersion</c> or <c>countingMethod</c>.</param>
/// <param name="Text">A person's words; null for the product's own, whose sentence the browser writes.</param>
/// <param name="Facts">What that sentence needs.</param>
/// <param name="Author">Who wrote it; null for the product.</param>
/// <param name="Mine">Whether the caller wrote it, and so may remove it.</param>
public sealed record DayNoteInfo(long Id, DateOnly Day, string Kind, string? Text, DayNoteFacts Facts, string? Author, bool Mine);

/// <summary>Writes a note.</summary>
/// <param name="Day">The day it is about; not after today.</param>
/// <param name="Text">What happened, in 3 to 120 characters.</param>
public sealed record DayNoteCreate(DateOnly? Day, string? Text);

/// <summary>The note that was written.</summary>
public sealed record DayNoteCreated(long Id);
