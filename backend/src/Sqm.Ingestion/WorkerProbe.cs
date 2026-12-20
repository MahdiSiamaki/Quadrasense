using System.Net;
using System.Text;
using Microsoft.Extensions.Options;

namespace Sqm.Ingestion;

/// <summary>Track the lease loop separately so a long import cannot look like a missed poll.</summary>
public sealed class WorkerPulse(TimeProvider clock)
{
    private long _beat = clock.GetTimestamp(), _poll = clock.GetTimestamp();
    private long _claimed, _failures;
    private int _jobs, _lanes, _steps;

    internal void Poll() => Interlocked.Exchange(ref _poll, clock.GetTimestamp());
    internal void Beat() => Interlocked.Exchange(ref _beat, clock.GetTimestamp());
    internal void HeartbeatFailure() => Interlocked.Increment(ref _failures);
    internal void BeginJob() { Interlocked.Increment(ref _jobs); Interlocked.Increment(ref _claimed); }
    internal void EndJob() { Poll(); Interlocked.Decrement(ref _jobs); }
    internal void SetLanes(int count) => Volatile.Write(ref _lanes, count);
    internal void BeginStep() => Interlocked.Increment(ref _steps);
    internal void EndStep() { Poll(); Interlocked.Decrement(ref _steps); }

    internal bool Live(TimeSpan limit) =>
        clock.GetElapsedTime(Interlocked.Read(ref _beat)) < limit &&
        (Volatile.Read(ref _jobs) > 0 || Volatile.Read(ref _steps) > 0 ||
            clock.GetElapsedTime(Interlocked.Read(ref _poll)) < limit);

    internal string Metrics(TimeSpan limit) => FormattableString.Invariant($"""
        sqm_worker_live {(Live(limit) ? 1 : 0)}
        sqm_worker_jobs_active {Volatile.Read(ref _jobs)}
        sqm_worker_jobs_claimed_total {Interlocked.Read(ref _claimed)}
        sqm_worker_lanes {Volatile.Read(ref _lanes)}
        sqm_worker_steps_active {Volatile.Read(ref _steps)}
        sqm_worker_heartbeat_failures_total {Interlocked.Read(ref _failures)}

        """);
}

internal sealed class WorkerProbe(WorkerPulse pulse, IConfiguration config,
    IOptions<ImportWorkerOptions> options, IHostApplicationLifetime lifetime) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var listener = new HttpListener();
        var host = config.GetValue<bool>("WorkerMetrics:ListenOnNetwork") ? "+" : "127.0.0.1";
        listener.Prefixes.Add($"http://{host}:{config.GetValue<int>("WorkerMetrics:Port")}/");
        listener.Start();
        var limit = TimeSpan.FromSeconds(Math.Max(120, options.Value.PollInterval.TotalSeconds * 6));
        using var watchdog = new Timer(_ =>
        {
            // Compose does not restart unhealthy containers until the main process exits.
            if (!pulse.Live(limit)) lifetime.StopApplication();
        }, null, limit, TimeSpan.FromSeconds(15));
        while (!stoppingToken.IsCancellationRequested)
        {
            var context = await listener.GetContextAsync().WaitAsync(stoppingToken).ConfigureAwait(false);
            using var response = context.Response;
            switch (context.Request.HttpMethod, context.Request.Url?.AbsolutePath)
            {
                case ("GET", "/health/live"):
                    response.StatusCode = pulse.Live(limit) ? 200 : 503;
                    break;
                case ("GET", "/metrics"):
                    response.ContentType = "text/plain; version=0.0.4; charset=utf-8";
                    var bytes = Encoding.UTF8.GetBytes(pulse.Metrics(limit));
                    response.ContentLength64 = bytes.Length;
                    try { await response.OutputStream.WriteAsync(bytes, stoppingToken).ConfigureAwait(false); }
                    catch (HttpListenerException) { /* scraper disconnected */ }
                    break;
                default:
                    response.StatusCode = 404;
                    break;
            }
        }
    }
}
