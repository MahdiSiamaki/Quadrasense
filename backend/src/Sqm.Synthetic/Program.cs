using System.Globalization;
using Sqm.Synthetic;

// A synthetic estate for a test bed (MCI red line FR-NSM-204/00 1-3 row 2, ADR-031):
//
//   dotnet run --project backend/src/Sqm.Synthetic -- --out <directory>
//              [--subscribers 2000] [--days 14] [--start 2026-01-01] [--seed 1]
//              [--shift-from 2026-01-05 --shift-to 2026-01-10]
//
// Writes a TAC catalogue and one daily change file a day. Upload the catalogue first, activate it, then the
// daily files in date order, through a test copy's Import Center - as a real delivery would arrive. Never
// into the production copy: nothing here is real, and the totals it shows would be fiction.

string? output = null;
var options = new SyntheticOptions();

for (var i = 0; i < args.Length; i++)
{
    var value = i + 1 < args.Length ? args[i + 1] : null;

    switch (args[i])
    {
        case "--out" when value is not null:
            output = value;
            i++;
            break;
        case "--subscribers" when int.TryParse(value, CultureInfo.InvariantCulture, out var subscribers) && subscribers > 0:
            options = options with { Subscribers = subscribers };
            i++;
            break;
        case "--days" when int.TryParse(value, CultureInfo.InvariantCulture, out var days) && days > 0:
            options = options with { Days = days };
            i++;
            break;
        case "--start" when DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var start):
            options = options with { Start = start };
            i++;
            break;
        case "--shift-from" or "--shift-to" when DateOnly.TryParseExact(
            value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var shift):
            options = args[i] == "--shift-from" ? options with { ShiftFrom = shift } : options with { ShiftTo = shift };
            i++;
            break;
        case "--seed" when int.TryParse(value, CultureInfo.InvariantCulture, out var seed):
            options = options with { Seed = seed };
            i++;
            break;
        default:
            Console.Error.WriteLine($"unrecognised argument: {args[i]}");
            return 2;
    }
}

if (output is null || !options.ValidShift)
{
    Console.Error.WriteLine("usage: Sqm.Synthetic --out <directory> [--subscribers N] [--days N] [--start yyyy-MM-dd] [--seed N] [--shift-from yyyy-MM-dd --shift-to yyyy-MM-dd]");
    return 2;
}

var written = SyntheticEstate.Write(output, options);

Console.WriteLine($"TAC catalogue: {written.TacFile} ({written.Models} models)");
Console.WriteLine($"daily files:   {written.DailyFiles.Count}, {written.Rows:N0} rows, from {Path.GetFileName(written.DailyFiles[0])}");
Console.WriteLine($"every IMSI starts {SyntheticEstate.ImsiPrefix} (ITU's test network); every number {SyntheticEstate.MsisdnPrefix}.");
Console.WriteLine("Upload to a test copy only: the catalogue first, activated, then the daily files in date order.");
return 0;
