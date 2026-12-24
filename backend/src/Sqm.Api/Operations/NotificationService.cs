using Microsoft.Extensions.Options;
using Sqm.Application.Notifications;
using Sqm.Application.Operations;
using Sqm.Application.Planning;
using Sqm.Application.Quality;
using Sqm.Application.Risk;

namespace Sqm.Api.Operations;

/// <summary>
/// Looks for what people are to be told (NF-13): every minute in the operational database - imports, requests,
/// backups - and every five in the analytical one - flagged days, risk and planning runs.
/// </summary>
/// <remarks>
/// It only records what happened. Who is told is decided when they look, by the permissions they have then.
/// One replica leads each round, by an advisory lock, as for the security notices.
/// </remarks>
public sealed partial class NotificationService : BackgroundService
{
    [LoggerMessage(EventId = 4940, Level = LogLevel.Information, Message = "Notifications raised: {Count} new")]
    private partial void LogRaised(int count);

    [LoggerMessage(EventId = 4941, Level = LogLevel.Error, Message = "The notification round failed")]
    private partial void LogRoundFailed(Exception exception);

    [LoggerMessage(EventId = 4942, Level = LogLevel.Warning, Message = "Results could not be looked at for notifications; tried again at the next look")]
    private partial void LogResultsFailed(Exception exception);

    private readonly INotificationStore _store;
    private readonly IFeedQualityReader _quality;
    private readonly IRiskReader _risk;
    private readonly IPlanningReader _planning;
    private readonly IOptionsMonitor<FeedQualityOptions> _qualityOptions;
    private readonly IOptionsMonitor<RiskOptions> _riskOptions;
    private readonly NotificationOptions _options;
    private readonly TimeSpan _backupOverdueAfter;
    private readonly TimeProvider _clock;
    private readonly ILogger<NotificationService> _logger;
    private DateTimeOffset _resultsDue = DateTimeOffset.MinValue;

    /// <summary>Creates the service.</summary>
    public NotificationService(
        INotificationStore store,
        IFeedQualityReader quality,
        IRiskReader risk,
        IPlanningReader planning,
        IOptionsMonitor<FeedQualityOptions> qualityOptions,
        IOptionsMonitor<RiskOptions> riskOptions,
        IOptions<NotificationOptions> options,
        IOptions<SecurityNoticeOptions> notices,
        TimeProvider clock,
        ILogger<NotificationService> logger)
    {
        ArgumentNullException.ThrowIfNull(options);
        ArgumentNullException.ThrowIfNull(notices);

        _store = store;
        _quality = quality;
        _risk = risk;
        _planning = planning;
        _qualityOptions = qualityOptions;
        _riskOptions = riskOptions;
        _options = options.Value;
        _backupOverdueAfter = notices.Value.BackupOverdueAfter;
        _clock = clock;
        _logger = logger;
    }

    /// <inheritdoc />
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await RoundAsync(stoppingToken).ConfigureAwait(false);
            }
            catch (Exception ex) when (ex is not OperationCanceledException || !stoppingToken.IsCancellationRequested)
            {
                // A database that does not answer in time is reported as a cancelled task. Only the host's own
                // stopping may pass: a background service that ends with an error stops the whole API.
                LogRoundFailed(ex);
            }

            try
            {
                await Task.Delay(_options.Interval, _clock, stoppingToken).ConfigureAwait(false);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }

    /// <summary>One round. Public for the tests.</summary>
    public async Task RoundAsync(CancellationToken ct)
    {
        await using var lead = await _store.TryLeadAsync(ct).ConfigureAwait(false);

        if (lead is null)
        {
            return;
        }

        var raised = await _store.RaiseDueAsync(_options, _backupOverdueAfter, ct).ConfigureAwait(false);

        var now = _clock.GetUtcNow();
        if (now >= _resultsDue)
        {
            _resultsDue = now + _options.ResultsInterval;

            try
            {
                raised += await _store.RaiseAsync(await ResultsAsync(now - _options.TellWithin, ct).ConfigureAwait(false), ct).ConfigureAwait(false);
            }
            catch (Exception ex) when (ex is not OperationCanceledException || !ct.IsCancellationRequested)
            {
                // The analytical database being away or too slow must not keep a held file from being told.
                LogResultsFailed(ex);
            }
        }

        if (raised > 0)
        {
            LogRaised(raised);
        }
    }

    private async Task<List<NewNotification>> ResultsAsync(DateTimeOffset since, CancellationToken ct)
    {
        var events = new List<NewNotification>();

        var imported = await _store.ImportedDaysAsync(since, ct).ConfigureAwait(false);
        if (imported.Count > 0)
        {
            var report = await FeedQualityReport.BuildAsync(
                _quality, _qualityOptions.CurrentValue, imported.Keys.Min(), imported.Keys.Max(), ct).ConfigureAwait(false);
            events.AddRange(ResultNotifications.FlaggedDays(report, imported));
        }

        // Its new entries are counted once, when the run is first seen, not at every look. A rule set that
        // judges nothing has nothing ready.
        var risk = _riskOptions.CurrentValue;
        var state = await _risk.GetStateAsync(risk.Floors, ct).ConfigureAwait(false);
        if (state.Run is { } run && run.PublishedAt > since && risk.Problems().Count == 0 && risk.Settings() is { Thresholds.Count: > 0 } settings)
        {
            var key = ResultNotifications.RiskKey(run);
            if (!(await _store.KnownAsync([key], ct).ConfigureAwait(false)).Contains(key))
            {
                long? entries = state.Before is null
                    ? null
                    : (await _risk.CountAsync(run, state.Before, settings.Thresholds, settings.MaxDefectShare, ct).ConfigureAwait(false)).Sum(c => c.New);
                events.Add(ResultNotifications.RiskReady(run, entries));
            }
        }

        if (ResultNotifications.PlanningReady(await _planning.GetStatusAsync(ct).ConfigureAwait(false), since) is { } planning)
        {
            events.Add(planning);
        }

        return events;
    }
}
