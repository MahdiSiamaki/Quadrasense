using System.Collections.Frozen;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Sqm.Application.Identity;
using Sqm.Application.Operations;
using Sqm.Infrastructure.Operations;

namespace Sqm.Integration.Tests;

/// <summary>The monitoring downloads as a browser asks for them: what comes back, what is refused, what is recorded.</summary>
public sealed class MonitoringDownloadTests(WebApplicationFactory<Program> factory, IdentityFixture fixture)
    : IClassFixture<WebApplicationFactory<Program>>, IClassFixture<IdentityFixture>, IAsyncDisposable
{
    private readonly Guid _instance = Guid.NewGuid();
    private readonly string _key = Guid.NewGuid().ToString("N");
    private readonly List<AuditEntry> _audited = [];
    private string[] _held = [Permissions.SystemAdmin, Permissions.DataExport];

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public async ValueTask DisposeAsync()
    {
        if (fixture.IsAvailable) await MonitoringArchiveTests.RemoveAsync(_instance);
    }

    private async Task<(HttpStatusCode Status, string? Type, string Body)> SendAsync(string path, object body)
    {
        await using var host = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.AddSingleton(TestStubs.Create<ISessionStore>((method, _) => method.Name switch
            {
                "ResolveAsync" => Task.FromResult<ResolvedSession?>(new ResolvedSession(Guid.NewGuid(),
                    new AuthenticatedUser(7, "reader", "Reader", false, _held.ToFrozenSet(StringComparer.Ordinal)),
                    DateTimeOffset.UtcNow, DateTimeOffset.UtcNow.AddHours(1), DateTimeOffset.UtcNow.AddHours(1))),
                "TouchAsync" => Task.CompletedTask,
                "DeleteExpiredAsync" => Task.FromResult(0),
                _ => throw new NotSupportedException(method.Name),
            }));
            services.AddSingleton(TestStubs.Create<IAuditLog>((_, args) =>
            {
                _audited.Add((AuditEntry)args[0]!);
                return Task.CompletedTask;
            }));
        }));
        using var client = host.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/monitoring/" + path) { Content = JsonContent.Create(body) };
        request.Headers.Add("Cookie", "sqm_session=user; sqm_csrf=t");
        request.Headers.Add("X-CSRF-Token", "t");
        using var response = await client.SendAsync(request, Ct);
        return (response.StatusCode, response.Content.Headers.ContentType?.MediaType, await response.Content.ReadAsStringAsync(Ct));
    }

    private object Selection(DateTimeOffset at) =>
        new { range = new { from = at.AddHours(-1), to = at.AddHours(1), currentOnly = false }, term = _key };

    private PostgresMonitoringStore Open()
    {
        if (!fixture.IsAvailable) Assert.Skip(fixture.UnavailableReason ?? "no database");
        return new PostgresMonitoringStore(fixture.DataSource);
    }

    [Fact]
    public async Task A_log_download_holds_the_whole_selection_and_is_recorded()
    {
        var store = Open();
        var at = DateTimeOffset.UtcNow.AddDays(-3);
        OperationalEvent[] events = [
            new(Guid.NewGuid(), at, "http", "info", "/api/v1/" + _key, "GET", 200, 15),
            new(Guid.NewGuid(), at.AddMinutes(1), "http", "error", "/api/v1/" + _key, "POST", 500, 1400),
        ];
        await store.AppendAsync(_instance, events, [], Ct);

        var (status, type, body) = await SendAsync("download", new { format = "csv", query = Selection(at) });

        Assert.Equal((HttpStatusCode.OK, "text/csv"), (status, type));
        var lines = body.TrimEnd().Split('\n');
        Assert.Equal(3, lines.Length);
        Assert.Contains("Correlation ID", lines[0], StringComparison.Ordinal);
        Assert.Contains(events[1].Id.ToString(), lines[1], StringComparison.Ordinal);
        Assert.Contains(events[0].Id.ToString(), lines[2], StringComparison.Ordinal);
        var entry = Assert.Single(_audited, a => a.Action == Permissions.DataExport);
        Assert.Equal((AuditOutcome.Success, "operations", 2), (entry.Outcome, entry.TargetType, (int)entry.Detail!["rows"]!));

        // A selection by identifier that the archive no longer answers in full is refused, not shortened.
        var ids = events.Select(e => e.Id).ToArray();
        Assert.Equal(HttpStatusCode.OK, (await SendAsync("download", new { format = "json", ids })).Status);
        Assert.Equal(HttpStatusCode.Conflict,
            (await SendAsync("download", new { format = "json", ids = ids.Append(Guid.NewGuid()) })).Status);
    }

    [Fact]
    public async Task A_selection_past_the_limit_is_refused_and_not_recorded_as_an_export()
    {
        var store = Open();
        var at = DateTimeOffset.UtcNow.AddDays(-3);
        var events = Enumerable.Range(0, AuditQuery.DownloadLimit + 1)
            .Select(n => new OperationalEvent(Guid.NewGuid(), at.AddMilliseconds(n), "http", "info", "/api/v1/" + _key, "GET", 200, 1))
            .ToArray();
        await store.AppendAsync(_instance, events, [], Ct);

        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, (await SendAsync("download", new { format = "csv", query = Selection(at) })).Status);
        Assert.DoesNotContain(_audited, a => a.Action == Permissions.DataExport && a.Outcome == AuditOutcome.Success);
    }

    [Fact]
    public async Task A_chart_download_holds_its_intervals()
    {
        var store = Open();
        var from = new DateTimeOffset(DateTimeOffset.UtcNow.Date.AddDays(-400), TimeSpan.Zero);
        ResourceReading Reading(int seconds, double cpu) => new(Guid.NewGuid(), from.AddSeconds(seconds), cpu, 500, 200, 5, "os", 1000, 300, []);
        await store.AppendAsync(_instance, [], [Reading(0, 10), Reading(15, 30)], Ct);

        var query = new { metric = "cpu", range = new { from, to = from.AddMinutes(1), currentOnly = false } };
        var (status, type, body) = await SendAsync("history/download", new { format = "json", query });

        Assert.Equal((HttpStatusCode.OK, "application/json"), (status, type));
        using var json = JsonDocument.Parse(body);
        Assert.Equal([10, 30], json.RootElement.EnumerateArray().Select(p => p.GetProperty("mean").GetDouble()));
        Assert.Equal("monitoring-history", Assert.Single(_audited, a => a.Action == Permissions.DataExport).TargetType);
    }

    [Theory]
    [InlineData("download")]
    [InlineData("history/download")]
    public async Task A_download_needs_the_export_permission_and_a_known_format(string path)
    {
        var at = DateTimeOffset.UtcNow;
        Assert.Equal(HttpStatusCode.BadRequest, (await SendAsync(path, new { format = "xml", query = Selection(at) })).Status);
        _held = [Permissions.SystemAdmin];
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(path, new { format = "csv", query = Selection(at) })).Status);
    }
}
