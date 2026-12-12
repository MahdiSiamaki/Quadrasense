using System.IO.Compression;
using System.Text;
using Sqm.Api.Infrastructure;
using Sqm.Application.Dashboards;
using Sqm.Contracts.Dashboards;

namespace Sqm.Integration.Tests;

/// <summary>Translate the report around a download while preserving the data the next program reads.</summary>
public sealed class PersianExportTests
{
    [Fact]
    public void Names_keep_Persian_letters_and_the_description_follows_the_reader()
    {
        var table = new WidgetTable(["tac"], [["00123456"]], "full", "Full table");
        var part = new WidgetCsvPart("one", "مدل گوشی", "test", "ok", null, table, []);
        var export = new DashboardCsvExport("نمای شبکه", DateTimeOffset.UtcNow, new DashboardLens(Range: "last90"), [part]);
        var file = DashboardCsvWriter.Write(export, persian: true);
        Assert.StartsWith("نمای-شبکه-مدل-گوشی-full-", file.FileName, StringComparison.Ordinal);
        Assert.Equal(DashboardCsvWriter.Write(export).Content, file.Content);
        var zip = DashboardCsvWriter.Write(export with { Parts = [part, part with { Id = "two" }] }, persian: true);
        using var archive = new ZipArchive(new MemoryStream(zip.Content), ZipArchiveMode.Read);
        Assert.NotNull(archive.GetEntry("مدل-گوشی-full.csv"));
        Assert.NotNull(archive.GetEntry("مدل-گوشی-full-2.csv"));
        using var reader = new StreamReader(archive.GetEntry("about.txt")!.Open(), Encoding.UTF8);
        var text = reader.ReadToEnd();
        Assert.Contains("داده‌های ۹۰ روز آخر", text, StringComparison.Ordinal);
        Assert.Contains("دامنه", text, StringComparison.Ordinal);
    }
}
