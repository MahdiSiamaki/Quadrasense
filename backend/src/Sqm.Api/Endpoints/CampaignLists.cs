using System.Globalization;
using System.Text;
using Sqm.Api.Auth;
using Sqm.Api.Infrastructure;
using Sqm.Application.IdentifierExports;
using Sqm.Application.Identity;
using Sqm.Application.Planning;
using Sqm.Contracts.IdentifierExports;
using Sqm.Domain.Identifiers;
using Sqm.Infrastructure.ClickHouse;

namespace Sqm.Api.Endpoints;

/// <summary>The numbers of one planning class, as a file: checked and counted when it is asked for, streamed when it is downloaded.</summary>
/// <remarks>
/// <b>What is approved is what leaves.</b> A request records the class and filters of one planning run and the count it
/// found; the download reads that run, not a newer one, and refuses once the run no longer holds its numbers.
/// </remarks>
internal static class CampaignLists
{
    /// <summary>Checks a request and counts its numbers.</summary>
    public static async Task<ExportCheck> CheckFileAsync(IdentifierExportCreate request, ExportServices services, CancellationToken ct)
    {
        var view = request.View ?? "sunset";
        if (view is not ("sunset" or "esim" or "slots"))
        {
            return ExportCheck.Refused(IdentifierExportEndpoints.Invalid("view", "\"sunset\", \"esim\" or \"slots\"."));
        }

        if (string.IsNullOrWhiteSpace(request.Class))
        {
            return ExportCheck.Refused(IdentifierExportEndpoints.Invalid("class", "The class to list."));
        }

        var filter = new PlanningFilter(Blank(request.Vendor), Blank(request.Model), Blank(request.DeviceType));
        if (filter.Any && !await services.Planning.CanNarrowAsync(request.RunId, view, request.Class, ct).ConfigureAwait(false))
        {
            return ExportCheck.Refused(IdentifierExportEndpoints.Invalid("vendor", PlanningEndpoints.NotNarrowable));
        }

        var status = await services.Planning.GetStatusAsync(ct).ConfigureAwait(false);
        var run = request.RunId is { } id
            ? status.Runs.FirstOrDefault(r => r.RunId == id)
            : status.Runs.Count > 0 ? status.Runs[0] : null;
        if (run is not { HasNumbers: true })
        {
            return ExportCheck.Refused(Results.Problem(statusCode: StatusCodes.Status409Conflict, title: "No such run",
                detail: "That planning run does not hold its numbers any more: only the two newest do. Ask from a current one."));
        }

        var count = await services.Planning.CountNumbersAsync(run.RunId, view, request.Class, request.Reason, filter, ct).ConfigureAwait(false);
        return new ExportCheck(
            new CampaignListDefinition(
                view, request.Class, request.Reason, filter.Vendor, filter.Model, filter.DeviceType, run.RunId, run.AsOfSequence, run.AsOfDate),
            ["msisdn"], count ?? 0, null);
    }

    /// <summary>Makes the file. Streamed: millions of numbers are never held in memory, here or in ClickHouse's answer.</summary>
    public static async Task<ExportFile> MakeFileAsync(
        long id, CampaignListDefinition d, long atMost, HttpContext http, ExportServices services, CancellationToken ct)
    {
        var filter = new PlanningFilter(d.Vendor, d.Model, d.DeviceType);
        var held = await services.Planning.CountNumbersAsync(d.RunId, d.View, d.Class, d.Reason, filter, ct).ConfigureAwait(false);
        if (held is not { } rows)
        {
            return new ExportFile(Results.Problem(statusCode: StatusCodes.Status410Gone, title: "The run is gone",
                detail: "The planning run this list was counted on no longer holds its numbers. Ask again from a current run."), null);
        }

        var reveal = CurrentUser.Require(http).Can(Permissions.IdentifierReveal);
        var reasons = ClickHousePlanningReader.Reasons.ToDictionary(r => r.Code, r => r.Label);
        var name = string.Create(CultureInfo.InvariantCulture,
            $"campaign-{id}-{d.View}-{d.Class}-{d.AsOfDate ?? d.AsOfSequence.ToString(CultureInfo.InvariantCulture)}.csv");

        return new ExportFile(Results.Stream(async body =>
        {
            await using var writer = new StreamWriter(body, new UTF8Encoding(encoderShouldEmitUTF8Identifier: true), bufferSize: 1 << 16);
            await writer.WriteAsync("Number,Class,Why not assessable,Handsets,Active bindings,Models held,Delivery,Business date\r\n").ConfigureAwait(false);

            var delivery = d.AsOfSequence.ToString(CultureInfo.InvariantCulture);
            var written = 0L;
            await services.Planning.StreamNumbersAsync(d.RunId, d.View, d.Class, d.Reason, filter, async row =>
            {
                // The run does not change, but the catalogue that turns a vendor into models can: never more than approved.
                if (written++ >= atMost)
                {
                    return;
                }

                var number = reveal ? row.Msisdn.ToString(CultureInfo.InvariantCulture) : IdentifierMask.Msisdn(row.Msisdn);
                await writer.WriteAsync(string.Join(',',
                    CsvExport.Field(number),
                    CsvExport.Field(d.Class),
                    CsvExport.Field(reasons.GetValueOrDefault(row.Reason) ?? string.Empty),
                    row.Handsets.ToString(CultureInfo.InvariantCulture),
                    row.Bindings.ToString(CultureInfo.InvariantCulture),
                    CsvExport.Field(string.Join("; ", row.Models)),
                    delivery,
                    d.AsOfDate ?? string.Empty) + "\r\n").ConfigureAwait(false);
            }, http.RequestAborted).ConfigureAwait(false);
        }, "text/csv; charset=utf-8", name), Math.Min(rows, atMost));
    }

    private static string? Blank(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
