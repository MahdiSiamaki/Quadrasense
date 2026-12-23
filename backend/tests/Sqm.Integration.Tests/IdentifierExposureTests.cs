using System.Collections.Frozen;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Sqm.Application.Abstractions;
using Sqm.Application.Identity;
using Sqm.Application.Lookup;
using Sqm.Application.Timeline;
using Sqm.Contracts.Dashboard;
using Sqm.Contracts.Lookup;
using Sqm.Domain.Bindings;
using Sqm.Domain.Timeline;

namespace Sqm.Integration.Tests;

/// <summary>
/// identifier.reveal decides complete identifiers on every page, and every lookup is audited.
/// </summary>
/// <remarks>
/// <para>
/// IMSI search and a device's identifier list honoured the permission; the MSISDN lookup and the
/// relationship explorer did not, so an analyst whose reveal was denied saw every SIM and handset
/// in full there. The product owner chose to enforce it everywhere. Masking stays off for anyone
/// who holds the permission, which the default roles do.
/// </para>
/// <para>
/// IMSI history - every number and handset one SIM was ever bound to - was the only lookup that
/// wrote no audit entry.
/// </para>
/// </remarks>
public sealed class IdentifierExposureTests : IClassFixture<WebApplicationFactory<Program>>, IAsyncDisposable
{
    private const string Imsi = "432110123456789";
    private const string Imei = "35085748123456";

    /// <summary>The next serial: the same phone's other IMEI, by the general rule.</summary>
    private const string OtherImei = "35085748123457";

    private readonly WebApplicationFactory<Program> _factory;
    private readonly List<AuditEntry> _audited = [];
    private readonly List<(TimelineCentre Centre, string Digits)> _timelines = [];
    private bool _reveal;
    private HistoryReadiness _history = HistoryReadiness.Ready;

    public IdentifierExposureTests(WebApplicationFactory<Program> factory) =>
        _factory = factory.WithWebHostBuilder(host => host.ConfigureTestServices(services =>
        {
            services.AddSingleton(TestStubs.Create<ISessionStore>((method, _) => method.Name switch
            {
                "ResolveAsync" => Task.FromResult<ResolvedSession?>(new ResolvedSession(
                    Guid.NewGuid(),
                    new AuthenticatedUser(3, "analyst", "Analyst", false, Held()),
                    DateTimeOffset.UtcNow, DateTimeOffset.UtcNow.AddHours(1), DateTimeOffset.UtcNow.AddHours(1))),
                "TouchAsync" => Task.CompletedTask,
                "DeleteExpiredAsync" => Task.FromResult(0),
                _ => throw new NotSupportedException(method.Name),
            }));
            services.AddSingleton(TestStubs.Create<IAuditLog>((method, args) =>
            {
                _audited.Add((AuditEntry)args[0]!);
                return Task.CompletedTask;
            }));
            services.AddSingleton(TestStubs.Create<IDeviceAnalyticsStore>((method, _) => method.Name switch
            {
                "GetBindingsForMsisdnAsync" => Task.FromResult(new BindingLookup(
                [
                    new BindingRow("9121234567", Imsi, Imei, "35085748", "Samsung", "Galaxy A32",
                        "Smartphone", true, new DateOnly(2026, 8, 31)),
                ], 0)),
                "GetRelationshipsAsync" => Task.FromResult(new RelationshipGraph(
                    "9121234567", RelatedKind.Msisdn, true, [],
                    [new RelatedNode(Imsi, RelatedKind.Imsi, 1, 1, null)],
                    [new RelatedNode(Imei, RelatedKind.Imei, 1, 1, null)],
                    [new PairedHandset("35085748123457", "Galaxy A32", 1, "nextSerial", 3, null)],
                    [], false, 1, 1)),
                "GetImsiHistoryAsync" => Task.FromResult(new ImsiHistoryOutcome(
                    [new ImsiHistoryRow(new DateOnly(2026, 8, 31), 5, 9121234567, Imei, null, null, true)],
                    false, 1, 1)),
                "SearchByImsiAsync" => Task.FromResult(new ImsiSearchOutcome([], 0, null, 1, 1)),
                "GetImeiPairRulesAsync" => Task.FromResult(ImeiPairRules.None),
                _ => throw new NotSupportedException(method.Name),
            }));
            services.AddSingleton(TestStubs.Create<ITimelineStore>((method, args) => method.Name switch
            {
                "GetReadinessAsync" => Task.FromResult(_history),
                "DataThroughAsync" => Task.FromResult<DateOnly?>(new DateOnly(2026, 8, 31)),
                "GetAsync" => Timeline((TimelineCentre)args[0]!, (string)args[1]!),
                _ => throw new NotSupportedException(method.Name),
            }));
        }));

    /// <summary>One number and one SIM, in one phone with two IMEIs since 29 August.</summary>
    private Task<StoredTimeline> Timeline(TimelineCentre centre, string digits)
    {
        _timelines.Add((centre, digits));
        StoredBinding On(string imei) => new(
            9121234567, 432110123456789, imei, "35085748", "Samsung", "Galaxy A32", false,
            [new BindingEvent(new DateOnly(2026, 8, 29), 3, ChangeLabel.Add)], true, "Smartphone");
        return Task.FromResult(new StoredTimeline([On(Imei), On(OtherImei)], 2, 1, 1));
    }

    /// <summary>
    /// Stops the host this test's constructor built, and closes its connections, when the test ends. xUnit
    /// builds the class for every test, and the fixture's factory disposes the hosts derived from it only
    /// when the class ends: kept that long, they filled the development database's connections
    /// (ImportJobRepositoryPoolTests).
    /// </summary>
    public ValueTask DisposeAsync() => _factory.DisposeAsync();

    [Fact]
    public async Task Msisdn_lookup_masks_sims_and_handsets_without_reveal()
    {
        var body = await PostAsync("/api/v1/lookup/msisdn", new { msisdn = "9121234567" });
        var row = body.GetProperty("bindings")[0];

        Assert.Equal("Masked", body.GetProperty("identifiers").GetString());
        Assert.Equal("9121234567", row.GetProperty("msisdn").GetString()); // what was typed
        Assert.DoesNotContain(Imsi, body.GetRawText(), StringComparison.Ordinal);
        Assert.DoesNotContain(Imei, body.GetRawText(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task Msisdn_lookup_is_complete_with_reveal()
    {
        _reveal = true;
        var body = await PostAsync("/api/v1/lookup/msisdn", new { msisdn = "9121234567" });

        Assert.Equal("Full", body.GetProperty("identifiers").GetString());
        Assert.Equal(Imsi, body.GetProperty("bindings")[0].GetProperty("imsi").GetString());
        Assert.Equal([Imei, OtherImei], Imeis(body));
    }

    private static List<string?> Imeis(JsonElement body) =>
        [.. body.GetProperty("current").GetProperty("handset").GetProperty("imeis").EnumerateArray().Select(i => i.GetString())];

    [Fact]
    public async Task What_a_number_is_on_now_comes_with_its_lookup_and_masks_the_handset_too()
    {
        var body = await PostAsync("/api/v1/lookup/msisdn", new { msisdn = "9121234567" });

        Assert.Equal([(TimelineCentre.Msisdn, "9121234567")], _timelines);
        Assert.DoesNotContain(OtherImei, body.GetRawText(), StringComparison.Ordinal);
        Assert.Equal(2, Imeis(body).Count);

        var current = body.GetProperty("current");
        Assert.Equal("2026-08-31", current.GetProperty("asOf").GetString());
        Assert.Equal(("certain", "Galaxy A32", "Samsung", "Smartphone", "2026-08-29"), (
            current.GetProperty("handset").GetProperty("certainty").GetString(), current.GetProperty("handset").GetProperty("marketingName").GetString(),
            current.GetProperty("handset").GetProperty("brand").GetString(), current.GetProperty("handset").GetProperty("deviceType").GetString(),
            current.GetProperty("handset").GetProperty("since").GetString()));
        Assert.Equal((true, "unknown", "2026-08-29"), (
            current.GetProperty("swap").GetProperty("recent").GetBoolean(), current.GetProperty("swap").GetProperty("ownerChange").GetString(),
            current.GetProperty("swap").GetProperty("simSince").GetString()));

        // Still one lookup in the trail, not two.
        Assert.Single(_audited);
    }

    [Theory]
    [InlineData(HistoryReadiness.Building)]
    [InlineData(HistoryReadiness.NotDeployed)]
    public async Task Without_a_complete_history_nothing_is_said_about_now(HistoryReadiness history)
    {
        _history = history;

        var body = await PostAsync("/api/v1/lookup/msisdn", new { msisdn = "9121234567" });

        Assert.Equal(JsonValueKind.Null, body.GetProperty("current").ValueKind);
        Assert.Equal(1, body.GetProperty("count").GetInt32());
        Assert.Empty(_timelines);
    }

    [Fact]
    public async Task One_SIM_gets_the_same_answer_whatever_the_filters_and_a_prefix_gets_none()
    {
        // The filter leaves no row of it.
        var body = await PostAsync("/api/v1/lookup/imsi/search", new { imsi = Imsi, manufacturer = "Nokia" });
        Assert.Equal((0, "certain"), (body.GetProperty("total").GetInt32(), body.GetProperty("current").GetProperty("handset").GetProperty("certainty").GetString()));
        Assert.DoesNotContain(OtherImei, body.GetRawText(), StringComparison.Ordinal);
        Assert.Equal([(TimelineCentre.Imsi, Imsi)], _timelines);

        body = await PostAsync("/api/v1/lookup/imsi/search", new { imsi = Imsi[..11] });
        Assert.Equal(JsonValueKind.Null, body.GetProperty("current").ValueKind);
        Assert.Single(_timelines);
    }

    [Fact]
    public async Task Relationship_neighbours_are_masked_without_reveal()
    {
        var body = await PostAsync("/api/v1/relationships/explore", new { identifier = "9121234567" });

        Assert.Equal("Masked", body.GetProperty("identifiers").GetString());
        Assert.Equal("9121234567", body.GetProperty("centre").GetString());
        Assert.DoesNotContain(Imsi, body.GetRawText(), StringComparison.Ordinal);
        Assert.DoesNotContain(Imei, body.GetRawText(), StringComparison.Ordinal);
        Assert.DoesNotContain("35085748123457", body.GetRawText(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task Relationship_neighbours_are_complete_with_reveal()
    {
        _reveal = true;
        var body = await PostAsync("/api/v1/relationships/explore", new { identifier = "9121234567" });

        Assert.Equal("Full", body.GetProperty("identifiers").GetString());
        Assert.Contains(Imsi, body.GetRawText(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task Imsi_history_is_audited()
    {
        await PostAsync("/api/v1/lookup/imsi/history", new { imsi = Imsi });

        var entry = Assert.Single(_audited);
        Assert.Equal(Permissions.LookupImsi, entry.Action);
        Assert.Equal("imsi.history", entry.TargetType);
        Assert.Equal(3, entry.ActorUserId);
        Assert.DoesNotContain(Imsi, JsonSerializer.Serialize(entry), StringComparison.Ordinal);
    }

    private FrozenSet<string> Held() =>
        new[] { Permissions.LookupSubscriber, Permissions.LookupImsi, Permissions.LookupImei }
            .Concat(_reveal ? [Permissions.IdentifierReveal] : [])
            .ToFrozenSet(StringComparer.Ordinal);

    private async Task<JsonElement> PostAsync(string path, object body)
    {
        using var client = _factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Post, path) { Content = JsonContent.Create(body) };
        request.Headers.Add("Cookie", "sqm_session=analyst; sqm_csrf=t");
        request.Headers.Add("X-CSRF-Token", "t");

        using var response = await client.SendAsync(request, TestContext.Current.CancellationToken);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<JsonElement>(TestContext.Current.CancellationToken);
    }
}
