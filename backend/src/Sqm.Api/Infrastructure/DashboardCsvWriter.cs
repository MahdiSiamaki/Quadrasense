using System.Globalization;
using System.IO.Compression;
using System.Text;
using Sqm.Application.Dashboards;

namespace Sqm.Api.Infrastructure;

/// <summary>A dashboard's CSV export as a file: one widget as a CSV, several as a ZIP.</summary>
/// <param name="FileName">The name to save it under; carries the scope.</param>
/// <param name="ContentType">text/csv or application/zip.</param>
/// <param name="Content">The bytes.</param>
/// <param name="Scope">visible, topN or full; several, comma-separated, for a ZIP of mixed widgets.</param>
public sealed record DashboardCsvFile(string FileName, string ContentType, byte[] Content, string Scope);

/// <summary>Writes a prepared CSV export through <see cref="CsvExport"/>, which neutralises formulas.</summary>
/// <remarks>
/// <para>
/// <b>The scope is in the name.</b> <c>…-top10.csv</c> is never mistaken for everything: a file says
/// whether it is what the card showed (<c>visible</c>), the card's top N of more (<c>topN</c>) or all the
/// source returned (<c>full</c>).
/// </para>
/// <para>
/// A ZIP carries <c>about.txt</c>: the dashboard, when it was prepared, the lens, each file's scope and
/// caveats, and the widgets left out and why - a CSV has no place to say any of that.
/// </para>
/// </remarks>
public static class DashboardCsvWriter
{
    /// <summary>The file for a prepared export.</summary>
    public static DashboardCsvFile Write(DashboardCsvExport export, bool persian = false)
    {
        ArgumentNullException.ThrowIfNull(export);

        var included = export.Parts.Where(p => p.Table is not null).ToList();
        var stamp = export.PreparedAt.UtcDateTime.ToString("yyyyMMdd-HHmm", CultureInfo.InvariantCulture);
        var dashboard = Slug(export.Name);

        if (export.Parts.Count == 1 && included.Count == 1)
        {
            var part = included[0];
            return new DashboardCsvFile(
                $"{dashboard}-{Slug(part.Title)}-{part.Table!.Scope}-{stamp}.csv", "text/csv; charset=utf-8",
                CsvExport.Write(part.Table.Headers, part.Table.Rows), part.Table.Scope);
        }

        using var buffer = new MemoryStream();
        using (var zip = new ZipArchive(buffer, ZipArchiveMode.Create, leaveOpen: true))
        {
            var used = new HashSet<string>(StringComparer.Ordinal);
            foreach (var part in included)
            {
                var name = Unique($"{Slug(part.Title)}-{part.Table!.Scope}.csv", used);
                var entry = zip.CreateEntry(name, CompressionLevel.Optimal);
                using var stream = entry.Open();
                stream.Write(CsvExport.Write(part.Table.Headers, part.Table.Rows));
            }

            var about = zip.CreateEntry("about.txt", CompressionLevel.Optimal);
            using var aboutStream = about.Open();
            aboutStream.Write(Encoding.UTF8.GetBytes(About(export, persian)));
        }

        var scopes = string.Join(",", included.Select(p => p.Table!.Scope).Distinct().Order(StringComparer.Ordinal));
        return new DashboardCsvFile($"{dashboard}-{stamp}.zip", "application/zip", buffer.ToArray(), scopes.Length == 0 ? "none" : scopes);
    }

    private static string About(DashboardCsvExport export, bool persian)
    {
        var text = new StringBuilder();
        text.AppendLine(CultureInfo.InvariantCulture, $"{export.Name}");
        if (persian)
        {
            text.AppendLine(CultureInfo.InvariantCulture,
                $"زمان تهیه \u2066{export.PreparedAt.UtcDateTime:yyyy-MM-dd HH:mm} UTC\u2069 با مجوزهای کاربر دریافت‌کننده");
            text.AppendLine(CultureInfo.InvariantCulture, $"فیلترها و شمارش — {Lens(export, true)}");
            text.AppendLine();
            text.AppendLine("دامنهٔ داده‌ها — visible محتوای نمایش‌داده‌شده، topN موارد برتر، full همهٔ داده‌های برگشتی منبع");
        }
        else
        {
            text.AppendLine(CultureInfo.InvariantCulture, $"Prepared {export.PreparedAt.UtcDateTime:yyyy-MM-dd HH:mm} UTC, for the person who exported it, with their permissions.");
            text.AppendLine(CultureInfo.InvariantCulture, $"Lens: {Lens(export, false)}");
            text.AppendLine();
            text.AppendLine("Scope: visible = what the card showed; topN = the card's top N of more; full = everything the source returned.");
        }
        text.AppendLine();

        foreach (var part in export.Parts)
        {
            text.AppendLine(CultureInfo.InvariantCulture, $"{part.Title} ({part.Type})");
            if (part.Table is { } table)
            {
                var scope = persian ? "دامنه" : "Scope";
                text.AppendLine(CultureInfo.InvariantCulture, $"  {scope}: {table.Scope}. {table.ScopeNote}");
            }
            else
            {
                var omitted = persian ? part.Status switch
                {
                    "forbidden" => "مجوز لازم را ندارید",
                    "interactive" => "نیازمند اجرای دستی",
                    "noData" => "بدون دادهٔ مستقل",
                    "notReady" => "منبع آماده نیست",
                    "error" => "خطا در تهیهٔ داده",
                    _ => "در خروجی نیامده است",
                } : "Not included";
                text.AppendLine(CultureInfo.InvariantCulture, $"  {omitted} ({part.Status}): {part.Reason}");
            }

            foreach (var note in part.Notes)
            {
                var heading = persian ? "توضیح" : "Note";
                text.AppendLine(CultureInfo.InvariantCulture, $"  {heading}: {note}");
            }

            text.AppendLine();
        }

        return text.ToString();
    }

    private static string Lens(DashboardCsvExport export, bool persian)
    {
        var l = export.Lens;
        var parts = new List<string>();
        if (l.CountBy is { } c)
        {
            parts.Add(persian ? $"شمارش بر اساس {c}" : $"count by {c}");
        }

        if (l.Range is { } r)
        {
            parts.Add(RangeText(r, persian));
        }

        if (l.Vendor is { } v)
        {
            parts.Add(persian ? $"سازندهٔ {v}" : $"vendor {v}");
        }

        if (l.DeviceType is { } d)
        {
            parts.Add(persian ? $"نوع دستگاه {d}" : $"device type {d}");
        }

        if (l.OperatingSystem is { } o)
        {
            parts.Add(persian ? $"سیستم‌عامل {o}" : $"OS {o}");
        }

        if (l.Tac is { } t)
        {
            parts.Add($"TAC {t}");
        }

        if (l.IncludeUnknownDevice is { } unknown)
        {
            parts.Add(persian
                ? (unknown ? "با دستگاه‌های ناشناخته" : "بدون دستگاه‌های ناشناخته")
                : (unknown ? "unknown devices included" : "unknown devices excluded"));
        }

        if (persian)
        {
            return parts.Count == 0 ? "پیش‌فرض‌های داشبورد" : string.Join("، ", parts);
        }

        return parts.Count == 0 ? "the dashboard's defaults" : string.Join(", ", parts);
    }

    /// <summary>A range as the dashboard's header words it, not as its token: "the last 90 days of data", not "last90".</summary>
    public static string RangeText(string range, bool persian = false)
    {
        if (range == "all")
        {
            return persian ? "همهٔ روزهای موجود" : "every available day";
        }

        if (range.StartsWith("last", StringComparison.Ordinal) && int.TryParse(range.AsSpan(4), NumberStyles.None, CultureInfo.InvariantCulture, out var days))
        {
            if (persian)
            {
                var digits = days.ToString(CultureInfo.InvariantCulture).Select(c => char.IsAsciiDigit(c) ? (char)('۰' + c - '0') : c);
                return $"داده‌های {string.Concat(digits)} روز آخر";
            }

            return $"the last {days} days of data";
        }

        var dots = range.IndexOf("..", StringComparison.Ordinal);
        if (persian)
        {
            return dots > 0 ? $"\u2066{range[..dots]}\u2069 تا \u2066{range[(dots + 2)..]}\u2069" : $"بازهٔ {range}";
        }

        return dots > 0 ? $"{range[..dots]} to {range[(dots + 2)..]}" : $"range {range}";
    }

    /// <summary>Letters of any script, digits and dashes: safe in a file name on every system.</summary>
    internal static string Slug(string value)
    {
        var text = new StringBuilder();
        foreach (var ch in value.ToLowerInvariant())
        {
            if (char.IsLetterOrDigit(ch))
            {
                text.Append(ch);
            }
            else if (text.Length > 0 && text[^1] != '-')
            {
                text.Append('-');
            }
        }

        var slug = text.ToString().Trim('-');
        return slug.Length == 0 ? "dashboard" : slug[..Math.Min(60, slug.Length)].Trim('-');
    }

    private static string Unique(string name, HashSet<string> used)
    {
        var candidate = name;
        for (var i = 2; !used.Add(candidate); i++)
        {
            candidate = name.Replace(".csv", $"-{i}.csv", StringComparison.Ordinal);
        }

        return candidate;
    }
}
