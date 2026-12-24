using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Sqm.Api.Operations;
using Sqm.Application.Notifications;
using Sqm.Application.Operations;
using Sqm.Application.Planning;
using Sqm.Application.Quality;
using Sqm.Application.Risk;
using Sqm.Contracts.Planning;
using Sqm.Domain.Quality;
using Sqm.Domain.Risk;

namespace Sqm.Integration.Tests;

/// <summary>When the service looks where (NF-13): the store and the readers stubbed, the clock moved by hand.</summary>
public sealed class NotificationServiceTests
{
    private static readonly DateOnly AsOf = new(2026, 11, 30);

    private readonly MovableClock _clock = new();
    private readonly List<string> _calls = [];
    private readonly List<NewNotification> _raised = [];
    private readonly HashSet<string> _known = [];
    private Dictionary<DateOnly, DateTimeOffset> _imported = [];
    private RiskPublishedRun? _before = new(1, AsOf.AddDays(-2), 1, DateTimeOffset.UtcNow.AddDays(-2));
    private TimeSpan _riskAge = TimeSpan.FromHours(1);
    private Exception? _analyticsFail;
    private Exception? _leadFails;
    private int _looks;
    private readonly TaskCompletionSource _thirdLook = new(TaskCreationOptions.RunContinuationsAsynchronously);
    private bool _leads = true;

    /// <summary>How HttpClient reports that ClickHouse did not answer in time: as a cancelled task.</summary>
    private static TaskCanceledException TimedOut() => new("HttpClient.Timeout elapsed", new TimeoutException());

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private sealed class Leader : IAsyncDisposable
    {
        public ValueTask DisposeAsync() => ValueTask.CompletedTask;
    }

    private Task<IAsyncDisposable?> Lead()
    {
        if (Interlocked.Increment(ref _looks) == 3)
        {
            _thirdLook.TrySetResult();
        }

        return _leadFails is null
            ? Task.FromResult<IAsyncDisposable?>(_leads ? new Leader() : null)
            : Task.FromException<IAsyncDisposable?>(_leadFails);
    }

    private NotificationService Service(RiskOptions? risk = null, TimeSpan? interval = null) => new(
        TestStubs.Create<INotificationStore>((method, args) =>
        {
            _calls.Add(method.Name);
            return method.Name switch
            {
                "TryLeadAsync" => Lead(),
                "RaiseDueAsync" => Task.FromResult(0),
                "ImportedDaysAsync" => Task.FromResult<IReadOnlyDictionary<DateOnly, DateTimeOffset>>(_imported),
                "KnownAsync" => Task.FromResult<IReadOnlySet<string>>(_known),
                "RaiseAsync" => Raise((IReadOnlyCollection<NewNotification>)args[0]!),
                _ => throw new NotSupportedException(method.Name),
            };
        }),
        TestStubs.Create<IFeedQualityReader>((method, _) =>
        {
            _calls.Add(method.Name);
            return method.Name switch
            {
                "GetDaysAsync" => Task.FromResult<IReadOnlyList<FeedQualityDay>>([]),
                "GetFilesAsync" => Task.FromResult<IReadOnlyList<FileFigures>>([]),
                _ => throw new NotSupportedException(method.Name),
            };
        }),
        TestStubs.Create<IRiskReader>((method, args) =>
        {
            _calls.Add(method.Name);
            return method.Name switch
            {
                "GetStateAsync" when _analyticsFail is not null => Task.FromException<RiskReadState>(_analyticsFail),
                "GetStateAsync" => Task.FromResult(new RiskReadState(
                    true, new RiskPublishedRun(2, AsOf, 1, DateTimeOffset.UtcNow - _riskAge), null, AsOf, new HashSet<DateOnly>(), _before)),
                "CountAsync" => Task.FromResult<IReadOnlyList<RiskRuleCount>>(
                    [new(RiskRule.HighDeviceCount30, 379, 359, 31, 4), new(RiskRule.SharedImeiSims30, 731, 669, 9, 2)]),
                _ => throw new NotSupportedException(method.Name),
            };
        }),
        TestStubs.Create<IPlanningReader>((method, _) => method.Name == "GetStatusAsync"
            ? Task.FromResult(new PlanningStatusResponse(true, [], null, null, null))
            : throw new NotSupportedException(method.Name)),
        new Monitor<FeedQualityOptions>(new FeedQualityOptions()),
        new Monitor<RiskOptions>(risk ?? Judging()),
        Options.Create(interval is { } i ? new NotificationOptions { Interval = i } : new NotificationOptions()),
        Options.Create(new SecurityNoticeOptions()),
        _clock,
        NullLogger<NotificationService>.Instance);

    private Task<int> Raise(IReadOnlyCollection<NewNotification> events)
    {
        _raised.AddRange(events);
        _known.UnionWith(events.Select(e => e.Key));
        return Task.FromResult(events.Count);
    }

    private static RiskOptions Judging() => new() { Thresholds = { HighDeviceCount30 = 20 }, MaxDefectShare = 0.5 };

    private sealed class Monitor<T>(T value) : IOptionsMonitor<T>
    {
        public T CurrentValue => value;

        public T Get(string? name) => value;

        public IDisposable? OnChange(Action<T, string?> listener) => null;
    }

    [Fact]
    public async Task Imports_are_looked_at_every_time_and_results_every_five_minutes()
    {
        var service = Service();

        await service.RoundAsync(Ct);
        _clock.Advance(TimeSpan.FromMinutes(1));
        await service.RoundAsync(Ct);
        Assert.Equal((2, 1), (_calls.Count(c => c == "RaiseDueAsync"), _calls.Count(c => c == "GetStateAsync")));

        _clock.Advance(TimeSpan.FromMinutes(4));
        await service.RoundAsync(Ct);
        Assert.Equal((3, 2), (_calls.Count(c => c == "RaiseDueAsync"), _calls.Count(c => c == "GetStateAsync")));

        // No file came in lately, so no day's file was judged.
        Assert.DoesNotContain("GetDaysAsync", _calls);
    }

    [Fact]
    public async Task New_entries_are_counted_once_for_a_run()
    {
        var service = Service();

        await service.RoundAsync(Ct);
        _clock.Advance(TimeSpan.FromMinutes(5));
        await service.RoundAsync(Ct);

        Assert.Single(_calls, c => c == "CountAsync");
        var told = Assert.Single(_raised);
        Assert.Equal(("riskReady", "2026-11-30", 40L), (told.Kind, told.Facts.Day, told.Facts.N));
    }

    [Fact]
    public async Task Without_an_earlier_day_a_run_is_told_without_a_number()
    {
        _before = null;

        await Service().RoundAsync(Ct);

        Assert.DoesNotContain("CountAsync", _calls);
        Assert.Null(Assert.Single(_raised).Facts.N);
    }

    [Fact]
    public async Task An_old_run_is_no_news_and_a_rule_set_that_judges_nothing_has_nothing_ready()
    {
        await Service(new RiskOptions()).RoundAsync(Ct);
        _riskAge = TimeSpan.FromDays(8);
        await Service().RoundAsync(Ct);

        Assert.Empty(_raised);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task The_analytical_database_being_away_keeps_nothing_else_from_being_told(bool tooSlow)
    {
        _analyticsFail = tooSlow ? TimedOut() : new HttpRequestException("away");
        var service = Service();

        await service.RoundAsync(Ct);
        _clock.Advance(TimeSpan.FromMinutes(1));
        await service.RoundAsync(Ct);

        Assert.Equal(2, _calls.Count(c => c == "RaiseDueAsync"));
        Assert.Empty(_raised);
    }

    // A background service that ends with an error stops the whole API.
    [Fact]
    public async Task A_round_that_times_out_does_not_end_the_service()
    {
        _leadFails = TimedOut();
        using var service = Service(interval: TimeSpan.FromMilliseconds(5));

        await service.StartAsync(Ct);
        await Task.WhenAny(_thirdLook.Task, service.ExecuteTask!).WaitAsync(TimeSpan.FromSeconds(30), Ct);

        Assert.True(_thirdLook.Task.IsCompleted);
        Assert.False(service.ExecuteTask!.IsCompleted);
        await service.StopAsync(Ct);
    }

    [Fact]
    public async Task A_replica_that_does_not_lead_looks_at_nothing()
    {
        _leads = false;

        await Service().RoundAsync(Ct);

        Assert.Equal(["TryLeadAsync"], _calls);
    }

    [Fact]
    public async Task Lately_imported_days_are_judged()
    {
        _imported = new() { [AsOf] = DateTimeOffset.UtcNow };

        await Service().RoundAsync(Ct);

        Assert.Contains("GetDaysAsync", _calls);
    }
}
