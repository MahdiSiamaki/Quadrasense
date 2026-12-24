using System.Globalization;
using System.Text;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Sqm.Application.DataImport;
using Sqm.Application.Quality;
using Sqm.Domain.Quality;
using Sqm.Ingestion.Processing;

namespace Sqm.Ingestion.Tests;

/// <summary>
/// A file unlike the files before it stops before a row of it is written, and is asked about once.
/// </summary>
/// <remarks>The real processor and worker against stubs; what is out of line is FileRulesTests' to prove.</remarks>
public sealed class ImportGateTests
{
    private static readonly DateOnly Day = new(2026, 8, 25);

    private static readonly ClaimedJob Job = new(
        7, "SQM", 41, "stored", "daily_subs_device_sim_info_2026-08-25.csv", "sha", 100, Day, 1, 3, 0, null);

    /// <summary>A thousand rows, half of them additions, some with their IMEI cut to eight digits.</summary>
    private static string File(int cut = 0) =>
        "msisdn,imsi,imei,label\n" + string.Concat(Enumerable.Range(0, 1_000).Select(i => string.Create(
            CultureInfo.InvariantCulture,
            $"91200{i:00000},4321100000{i:00000},35085748{(i < cut ? "" : i.ToString("000000", CultureInfo.InvariantCulture))},{(i % 2 == 0 ? "add" : "remove")}\n")));

    [Fact]
    public async Task A_file_with_a_tenth_of_its_IMEIs_cut_is_held_and_nothing_is_written()
    {
        var run = new Run(File(cut: 100));

        var outcome = await run.ProcessAsync();

        Assert.Equal(ImportJobStatus.Held, outcome!.Status);
        Assert.Equal((Day, 1_000, false), (outcome.BusinessDate!.Value, outcome.Counters.RowsInput, outcome.MakeEffective));
        Assert.Empty(run.Calls);

        // Everything that was compared is kept, not only what stopped it.
        Assert.Equal(28, outcome.Hold!.Files);
        Assert.Equal(["rows", "addedShare", "noHandsetShare", "malformedShare"], outcome.Hold.Measures.Select(m => m.Measure));
        var stopped = Assert.Single(outcome.Hold.Measures, m => m.Out);
        Assert.Equal(("malformedShare", 0.1), (stopped.Measure, stopped.Value));
    }

    [Fact]
    public async Task An_ordinary_file_goes_in()
    {
        var run = new Run(File());

        await Assert.ThrowsAsync<OperationCanceledException>(run.ProcessAsync); // the stop at the load

        Assert.Contains("LoadDailyEventsAsync", run.Calls);
    }

    [Fact]
    public async Task A_file_somebody_let_in_is_not_asked_about_again()
    {
        var run = new Run(File(cut: 100)) { LetIn = true };

        await Assert.ThrowsAsync<OperationCanceledException>(run.ProcessAsync); // the stop at the load

        Assert.Contains("LoadDailyEventsAsync", run.Calls);
        Assert.Null(run.ComparedUpTo);
    }

    [Fact]
    public async Task A_file_is_compared_with_the_files_before_its_own_day()
    {
        // A late day: what came after it is in the data already, and says nothing about it.
        var run = new Run(File(cut: 100));

        await run.ProcessAsync();

        Assert.Equal(Day.AddDays(-1), run.ComparedUpTo);
    }

    [Fact]
    public async Task A_cancel_that_came_first_wins_over_the_gate()
    {
        var run = new Run(File(cut: 100)) { CancelRequested = true };

        Assert.Equal(ImportJobStatus.Cancelled, (await run.ProcessAsync())!.Status);
    }

    [Fact]
    public async Task The_worker_records_a_held_file_as_held_and_not_as_finished()
    {
        var request = new HoldRequest(28, [new HoldMeasure("rows", 1, 100, 50, null, true)]);
        var recorded = new TaskCompletionSource<object?[]>(TaskCreationOptions.RunContinuationsAsynchronously);
        var claims = 0;
        var calls = new List<string>();

        var worker = new ImportWorker(
            Stub.Create<IImportJobRepository>((m, args) =>
            {
                lock (calls)
                {
                    calls.Add(m.Name);
                }

                switch (m.Name)
                {
                    case "ClaimNextAsync":
                        return Task.FromResult(Interlocked.Increment(ref claims) == 1 ? Job : null);
                    case "RenewLeaseAsync":
                        return Task.FromResult(true);
                    case "HoldAsync":
                        recorded.TrySetResult(args);
                        return Task.FromResult(true);
                    default:
                        return Stub.Default(m);
                }
            }),
            Stub.Create<IImportFileStore>((m, _) => m.Name == "IsReachableAsync" ? Task.FromResult(true) : Stub.Default(m)),
            [new Holds(request)],
            [],
            Lanes.One(),
            Options.Create(new ImportWorkerOptions { WorkerId = "test", PollInterval = TimeSpan.FromMilliseconds(20) }),
            NullLogger<ImportWorker>.Instance);

        await worker.StartAsync(CancellationToken.None);
        var args = await recorded.Task.WaitAsync(TimeSpan.FromSeconds(10));
        await worker.StopAsync(CancellationToken.None);

        Assert.Equal([Job.JobId, request, 1_000L, Day, "test"], args.Take(5));
        Assert.DoesNotContain("CompleteAsync", calls);
    }

    /// <summary>A processor that stops its file at the gate.</summary>
    private sealed class Holds(HoldRequest request) : IImportProcessor
    {
        public string SourceCode => "SQM";

        public Task<ImportOutcome> ProcessAsync(ClaimedJob job, IImportContext context, CancellationToken ct) =>
            Task.FromResult(new ImportOutcome(
                ImportJobStatus.Held, new ImportCounters(RowsInput: 1_000), false, "held", Day, request));
    }

    /// <summary>One import of one file, after a month of ordinary ones.</summary>
    private sealed class Run(string file)
    {
        /// <summary>What was asked of the analytics store. Nothing, for a file that stops at the gate.</summary>
        public List<string> Calls { get; } = [];

        /// <summary>The last day the file was compared with; null when it was not compared.</summary>
        public DateOnly? ComparedUpTo { get; private set; }

        public bool LetIn { get; init; }

        public bool CancelRequested { get; init; }

        public async Task<ImportOutcome?> ProcessAsync()
        {
            var analytics = Stub.Create<IAnalyticsIngestionStore>((m, _) =>
            {
                Calls.Add(m.Name);
                return m.Name == "LoadDailyEventsAsync" ? throw new OperationCanceledException("past the gate") : Stub.Default(m);
            });
            var repository = Stub.Create<IImportJobRepository>((m, args) => m.Name switch
            {
                "ResolveSchemaAsync" => Task.FromResult(new SchemaResolution(SchemaVerdict.Known, 1, "v1", "known")),
                "IsLetInAsync" => Task.FromResult(LetIn && (long)args[0]! == Job.FileId),
                _ => Stub.Default(m),
            });
            var reader = Stub.Create<IFeedQualityReader>((m, args) =>
            {
                ComparedUpTo = (DateOnly?)args[0];
                return Task.FromResult<IReadOnlyList<FileFigures>>(
                    [.. Enumerable.Range(1, 40).Select(i => new FileFigures(Day.AddDays(-i), 1_000 + (i % 7), 500 + (i % 5), 0, 1))]);
            });
            var context = Stub.Create<IImportContext>((m, _) => m.Name switch
            {
                "OpenFileAsync" => Task.FromResult<Stream>(new MemoryStream(Encoding.UTF8.GetBytes(file))),
                "IsCancellationRequestedAsync" => Task.FromResult(CancelRequested),
                "get_CancelledByOperator" => false,
                _ => Stub.Default(m),
            });

            return await new SqmDailyProcessor(
                analytics,
                repository,
                new DashboardSnapshot(
                    analytics, repository,
                    new MartRefresh(analytics, Stub.Create<ITacVersionStore>((m, _) => Stub.Default(m)), NullLogger<MartRefresh>.Instance),
                    NullLogger<DashboardSnapshot>.Instance),
                new FeedQualityMonitor(
                    analytics, reader, Options.Create(new FeedQualityOptions()), NullLogger<FeedQualityMonitor>.Instance),
                new RiskDayStep(analytics, NullLogger<RiskDayStep>.Instance),
                new TacDayStep(analytics, NullLogger<TacDayStep>.Instance),
                NullLogger<SqmDailyProcessor>.Instance).ProcessAsync(Job, context, CancellationToken.None);
        }
    }
}
