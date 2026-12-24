using System.Collections.Frozen;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Sqm.Application.DataImport;
using Sqm.Application.Identity;

namespace Sqm.Integration.Tests;

/// <summary>
/// Whoever sees imports sees what is held; whoever may repeat one decides, and says why.
/// </summary>
/// <remarks>The real host with the job store stubbed; the store is proven against PostgreSQL in ImportQueueTests.</remarks>
public sealed class ImportGateEndpointTests : IClassFixture<WebApplicationFactory<Program>>, IAsyncDisposable
{
    private readonly WebApplicationFactory<Program> _factory;
    private readonly List<(long Job, bool LetIn, string Reason, string Actor)> _decisions = [];
    private string[] _permissions = [Permissions.ImportView, Permissions.ImportReprocess];
    private HoldDecisionResult _answer = HoldDecisionResult.Taken;

    public ImportGateEndpointTests(WebApplicationFactory<Program> factory) =>
        _factory = factory.WithWebHostBuilder(host => host.ConfigureTestServices(services =>
        {
            services.AddSingleton(TestStubs.Create<ISessionStore>((method, _) => method.Name switch
            {
                "ResolveAsync" => Task.FromResult<ResolvedSession?>(new ResolvedSession(
                    Guid.NewGuid(),
                    new AuthenticatedUser(7, "operator", "Operator", false, _permissions.ToFrozenSet(StringComparer.Ordinal)),
                    DateTimeOffset.UtcNow, DateTimeOffset.UtcNow.AddHours(1), DateTimeOffset.UtcNow.AddHours(1))),
                "TouchAsync" => Task.CompletedTask,
                "DeleteExpiredAsync" => Task.FromResult(0),
                _ => throw new NotSupportedException(method.Name),
            }));
            services.AddSingleton(TestStubs.Create<IAuditLog>((_, _) => Task.CompletedTask));
            services.AddSingleton(TestStubs.Create<IImportJobRepository>((method, args) => method.Name switch
            {
                "GetHeldAsync" => Task.FromResult<IReadOnlyList<HeldImport>>(
                [
                    new HeldImport(9_412, "SQM", "daily_subs_device_sim_info_2026-12-02.csv", new DateOnly(2026, 12, 2),
                        new DateTimeOffset(2026, 12, 3, 8, 0, 0, TimeSpan.Zero), 2,
                        [new HoldMeasure("rows", 3_100_000, 7_000_000, 3_500_000, null, true)]),
                ]),
                "DecideHoldAsync" => Decide((long)args[0]!, (bool)args[1]!, (string)args[2]!, (string)args[3]!),
                "RequestCancellationAsync" => Task.FromResult(CancelRequestResult.Held),
                _ => throw new NotSupportedException(method.Name),
            }));
        }));

    /// <summary>See ModelArrivalEndpointTests: the host a test built ends with the test.</summary>
    public ValueTask DisposeAsync() => _factory.DisposeAsync();

    private Task<HoldDecisionResult> Decide(long job, bool letIn, string reason, string actor)
    {
        _decisions.Add((job, letIn, reason, actor));
        return Task.FromResult(_answer);
    }

    private async Task<(HttpStatusCode Status, JsonElement Body)> SendAsync(HttpMethod method, string path, object? body = null)
    {
        using var client = _factory.CreateClient();
        using var request = new HttpRequestMessage(method, "/api/v1/imports/" + path);
        request.Headers.Add("Cookie", "sqm_session=operator; sqm_csrf=t");
        request.Headers.Add("X-CSRF-Token", "t");
        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }

        using var response = await client.SendAsync(request, TestContext.Current.CancellationToken);
        var text = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        return (response.StatusCode, text.Length > 0 && text[0] is '{' or '[' ? JsonDocument.Parse(text).RootElement.Clone() : default);
    }

    [Fact]
    public async Task What_is_held_names_the_file_what_is_unusual_and_what_waits_behind_it()
    {
        _permissions = [Permissions.ImportView];

        var (status, body) = await SendAsync(HttpMethod.Get, "held");

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal("""
            [{"jobId":9412,"sourceCode":"SQM","originalFileName":"daily_subs_device_sim_info_2026-12-02.csv","businessDate":"2026-12-02","heldAt":"2026-12-03T08:00:00+00:00","waitingBehind":2,"measures":[{"measure":"rows","value":3100000,"usual":7000000,"low":3500000,"high":null,"out":true}]}]
            """, body.GetRawText());
    }

    [Theory]
    [InlineData("release", true)]
    [InlineData("refuse", false)]
    public async Task A_decision_carries_its_reason_and_who_took_it(string answer, bool letIn)
    {
        var (status, _) = await SendAsync(HttpMethod.Post, "9412/" + answer, new { reason = "  the operator confirmed it  " });

        Assert.Equal(HttpStatusCode.NoContent, status);
        Assert.Equal((9_412L, letIn, "the operator confirmed it", "operator"), Assert.Single(_decisions));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("  too short ")]
    [InlineData("long")]
    public async Task A_decision_without_a_reason_is_not_taken(string? reason)
    {
        var (status, body) = await SendAsync(
            HttpMethod.Post, "9412/release", new { reason = reason == "long" ? new string('x', 501) : reason });

        Assert.Equal(HttpStatusCode.BadRequest, status);
        Assert.Equal("Give a reason of 10 to 500 characters.", body.GetProperty("detail").GetString());
        Assert.Empty(_decisions);
    }

    [Theory]
    [InlineData(HoldDecisionResult.NotHeld, HttpStatusCode.Conflict)]
    [InlineData(HoldDecisionResult.NotFound, HttpStatusCode.NotFound)]
    public async Task A_file_that_does_not_wait_is_not_decided_about(HoldDecisionResult result, HttpStatusCode expected)
    {
        _answer = result;

        Assert.Equal(expected, (await SendAsync(HttpMethod.Post, "9412/refuse", new { reason = "half the rows are missing" })).Status);
    }

    [Fact]
    public async Task Seeing_imports_is_not_enough_to_decide()
    {
        _permissions = [Permissions.ImportView, Permissions.ImportCancel];

        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Post, "9412/release", new { reason = "let me try it" })).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Post, "9412/refuse", new { reason = "let me try it" })).Status);
        Assert.Empty(_decisions);
    }

    [Fact]
    public async Task A_held_file_is_not_cancelled()
    {
        _permissions = [Permissions.ImportView, Permissions.ImportCancel];

        var (status, body) = await SendAsync(HttpMethod.Post, "9412/cancel");

        Assert.Equal(HttpStatusCode.Conflict, status);
        Assert.Equal("Let the file in or refuse it, and say why.", body.GetProperty("detail").GetString());
    }
}
