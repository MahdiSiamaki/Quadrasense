using System.Diagnostics;
using Sqm.Api.Infrastructure;
using Sqm.Application.Operations;

namespace Sqm.Api.Operations;

/// <summary>Capture safe event fields and keep a small live tail during database outages.</summary>
public sealed class OperationalLog(TimeProvider clock, MonitoringBuffer buffer) : ILoggerProvider
{
    private readonly Queue<OperationalEvent> _requests = new();
    private readonly Queue<OperationalEvent> _warnings = new();
    private readonly Lock _gate = new();

    public OperationalEvent[] Recent()
    {
        lock (_gate)
            return [.. _requests.Concat(_warnings).OrderByDescending(e => e.At)];
    }

    private bool Append(OperationalEvent entry, bool reserved = false)
    {
        if (!buffer.Add(entry, reserved)) return false;
        lock (_gate)
        {
            // Reserve room for service faults even when request volume is high.
            var queue = entry.Kind == "http" ? _requests : _warnings;
            queue.Enqueue(entry);
            if (queue.Count > (queue == _requests ? 1000 : 250)) queue.Dequeue();
        }
        return true;
    }

    public async Task ObserveAsync(HttpContext http, RequestDelegate next)
    {
        ArgumentNullException.ThrowIfNull(http);
        ArgumentNullException.ThrowIfNull(next);
        // Keep only matched templates. A route value or query can be a subscriber ID.
        var route = (http.GetEndpoint() as RouteEndpoint)?.RoutePattern.RawText;
        if (route is null || !route.StartsWith("/api/", StringComparison.Ordinal) ||
            route.StartsWith("/api/v1/monitoring/", StringComparison.Ordinal))
        {
            await next(http).ConfigureAwait(false);
            return;
        }
        if (!buffer.TryReserve())
        {
            http.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
            http.Response.Headers.RetryAfter = "30";
            return;
        }
        var started = clock.GetTimestamp();
        var recorded = 0;
        void Record(int status)
        {
            if (Interlocked.Exchange(ref recorded, 1) != 0) return;
            if (http.RequestAborted.IsCancellationRequested) status = 499;
            var level = status >= 500 ? "error" : status >= 400 ? "warning" : "info";
            if (!Append(new(Guid.NewGuid(), MonitoringBuffer.Timestamp(clock), "http", level, route, http.Request.Method,
                status, (long)clock.GetElapsedTime(started).TotalMilliseconds, http.TraceIdentifier,
                http.Items[CorrelationIdMiddleware.HeaderName] as string), reserved: true))
            {
                // Storage disappeared after admission. Do not start a successful response.
                http.Abort();
            }
        }
        http.Response.OnStarting(() =>
        {
            Record(http.Response.StatusCode);
            return Task.CompletedTask;
        });
        var completed = false;
        try
        {
            await next(http).ConfigureAwait(false);
            completed = true;
        }
        finally
        {
            Record(completed ? http.Response.StatusCode : 500);
        }
    }

    public ILogger CreateLogger(string categoryName) => new DiagnosticLogger(this, categoryName);

    public void Dispose() { }

    private sealed class DiagnosticLogger(OperationalLog owner, string category) : ILogger
    {
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => logLevel is >= LogLevel.Warning and < LogLevel.None &&
            category != typeof(MonitoringWriter).FullName &&
            (category.StartsWith("Sqm.", StringComparison.Ordinal) ||
             category.StartsWith("Microsoft.AspNetCore.Diagnostics.", StringComparison.Ordinal));

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception,
            Func<TState, Exception?, string> formatter)
        {
            if (!IsEnabled(logLevel)) return;
            // Do not call formatter or retain state, scopes, stack traces or messages.
            owner.Append(new(Guid.NewGuid(), owner.Now, "service",
                logLevel == LogLevel.Warning ? "warning" : logLevel == LogLevel.Critical ? "critical" : "error",
                category, EventCode: eventId.Id, ExceptionType: exception?.GetType().Name));
        }
    }

    private DateTimeOffset Now => MonitoringBuffer.Timestamp(clock);
}
