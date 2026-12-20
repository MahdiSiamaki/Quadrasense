using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.Routing.Patterns;
using Microsoft.Extensions.Logging;
using Sqm.Api.Operations;

namespace Sqm.Integration.Tests;

public sealed class OperationalLogTests
{
    private sealed class LastTick : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => DateTimeOffset.UnixEpoch.AddTicks(9999);
    }

    [Fact]
    public void CaptureUsesArchivePrecisionBeforeWritingToTheJournal()
    {
        using var buffer = new MonitoringBuffer();
        using var log = new OperationalLog(new LastTick(), buffer);
        log.CreateLogger("Sqm.Api.Example").Log(LogLevel.Warning, new EventId(1), "fixture", null, static (s, _) => s);
        Assert.Equal(DateTimeOffset.UnixEpoch.AddTicks(9990), Assert.Single(log.Recent()).At);
    }

    [Fact]
    public async Task TemplatesAndExceptionTypesSurviveButValuesAndMessagesDoNot()
    {
        using var log = new OperationalLog(TimeProvider.System, new MonitoringBuffer());
        var http = new DefaultHttpContext();
        http.Request.Method = "GET";
        http.Request.Path = "/api/v1/example/privateValue";
        http.Request.QueryString = new("?search=privateValue");
        http.SetEndpoint(new RouteEndpoint(_ => Task.CompletedTask,
            RoutePatternFactory.Parse("/api/v1/example/{id}"), 0, null, null));
        await log.ObserveAsync(http, context =>
        {
            context.Response.StatusCode = 403;
            return Task.CompletedTask;
        });
        var logger = log.CreateLogger("Sqm.Api.Example");
        logger.Log(LogLevel.Error, new EventId(9), "privateValue", new IOException("privateValue"),
            (_, _) => throw new InvalidOperationException("Never format log contents"));
        var entries = log.Recent();
        Assert.Equal("/api/v1/example/{id}", Assert.Single(entries, e => e.Status == 403).Source);
        Assert.Equal(nameof(IOException), Assert.Single(entries, e => e.EventCode == 9).ExceptionType);
        Assert.DoesNotContain("privateValue", JsonSerializer.Serialize(entries), StringComparison.Ordinal);
    }

    [Fact]
    public void WarningBufferEvictsOldestAndSkipsLowSeverityEvents()
    {
        using var log = new OperationalLog(TimeProvider.System, new MonitoringBuffer());
        var logger = log.CreateLogger("Sqm.Api.Example");
        for (var i = 0; i <= 250; i++)
            logger.Log(LogLevel.Warning, new EventId(i), "warning", null, static (s, _) => s);
        logger.Log(LogLevel.Information, new EventId(251), "ignored", null, static (s, _) => s);
        var entries = log.Recent();
        Assert.Equal(250, entries.Length);
        Assert.DoesNotContain(entries, e => e.EventCode == 0);
        Assert.Contains(entries, e => e.EventCode == 250);
    }
}
