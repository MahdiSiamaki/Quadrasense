using System.Diagnostics;
using Sqm.Api.Infrastructure;

namespace Sqm.Api.Operations;

public sealed record OperationalEvent(Guid Id, DateTimeOffset At, string Kind, string Level, string Source,
    string? Method = null, int? Status = null, long? ElapsedMs = null, string? RequestId = null,
    string? CorrelationId = null, int? EventCode = null, string? ExceptionType = null);

/// <summary>Short-lived diagnostics, never the audit trail or the durable stdout log.</summary>
public sealed class OperationalLog(TimeProvider clock) : ILoggerProvider
{
    private readonly Queue<OperationalEvent> _requests = new();
    private readonly Queue<OperationalEvent> _warnings = new();
    private readonly Lock _gate = new();

    public OperationalEvent[] Recent()
    {
        lock (_gate)
            return [.. _requests.Concat(_warnings).OrderByDescending(e => e.At)];
    }

    private void Append(OperationalEvent entry)
    {
        lock (_gate)
        {
            // Reserve room for service faults even when request volume is high.
            var queue = entry.Kind == "http" ? _requests : _warnings;
            queue.Enqueue(entry);
            if (queue.Count > (queue == _requests ? 1000 : 250)) queue.Dequeue();
        }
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
        var started = clock.GetTimestamp();
        var completed = false;
        try
        {
            await next(http).ConfigureAwait(false);
            completed = true;
        }
        finally
        {
            var status = http.RequestAborted.IsCancellationRequested ? 499 : completed ? http.Response.StatusCode : 500;
            var level = status >= 500 ? "error" : status >= 400 ? "warning" : "info";
            Append(new(Guid.NewGuid(), clock.GetUtcNow(), "http", level, route, http.Request.Method,
                status, (long)clock.GetElapsedTime(started).TotalMilliseconds, http.TraceIdentifier,
                http.Items[CorrelationIdMiddleware.HeaderName] as string));
        }
    }

    public ILogger CreateLogger(string categoryName) => new DiagnosticLogger(this, categoryName);

    public void Dispose() { }

    private sealed class DiagnosticLogger(OperationalLog owner, string category) : ILogger
    {
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => logLevel is >= LogLevel.Warning and < LogLevel.None &&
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

    private DateTimeOffset Now => clock.GetUtcNow();
}
