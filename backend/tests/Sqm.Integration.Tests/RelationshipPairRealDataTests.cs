using System.Net.Http.Headers;
using System.Text;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Sqm.Contracts.Lookup;
using Sqm.Infrastructure.ClickHouse;

namespace Sqm.Integration.Tests;

/// <summary>
/// The dual-SIM pair is found from whichever end the search starts: the handset, its other radio,
/// or the number they share.
/// </summary>
/// <remarks>
/// <para>
/// The case is the one that found the twin-TAC scheme (docs/architecture/14-relationship-explorer.md):
/// a Galaxy A51 whose two IMEIs are one serial in TACs a hundred apart, 35446411 and 35446511, both
/// carrying the same numbers. Until 2026-10-19 a search by either IMEI showed no pair: the pair
/// search ran only when the graph had other handsets, and a handset centre never does.
/// </para>
/// <para>
/// Real data, as the API's user. The pair is found in the data rather than named here: the
/// repository is public, and no subscriber's identifiers belong in it. Skips, saying so, without
/// the database, or if the feed holds no such pair sharing a number - the data moves, and this does
/// not invent it.
/// </para>
/// </remarks>
[Collection("clickhouse-scratch")]
public sealed class RelationshipPairRealDataTests : IAsyncLifetime
{
    private const string Endpoint = "http://localhost:18123/";

    private readonly HttpClient _reader = ClickHouseTestHttp.Client(TimeSpan.FromMinutes(1));
    private string? _unavailable;
    private string _handset = "";
    private string _otherRadio = "";
    private string _sharedNumber = "";

    public async ValueTask InitializeAsync()
    {
        _reader.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
            "Basic", Convert.ToBase64String(Encoding.UTF8.GetBytes("sqm_app:sqm_dev")));

        try
        {
            // Two short ranges of the table's key, one per TAC: the same serial in both, sharing a
            // number, and no more than two numbers, as a dual-SIM phone has.
            using var response = await _reader.PostAsync(Endpoint, new StringContent("""
                SELECT a.imei, b.imei, toString(min(a.msisdn))
                FROM (SELECT imei, msisdn FROM sqm.binding_by_imei FINAL
                      WHERE imei >= '35446411' AND imei < '35446412' AND length(imei) = 14) AS a
                INNER JOIN (SELECT imei, msisdn FROM sqm.binding_by_imei FINAL
                      WHERE imei >= '35446511' AND imei < '35446512' AND length(imei) = 14) AS b
                    ON substring(a.imei, 9) = substring(b.imei, 9) AND a.msisdn = b.msisdn
                GROUP BY a.imei, b.imei
                HAVING uniqExact(a.msisdn) <= 2
                ORDER BY a.imei
                LIMIT 1
                FORMAT TabSeparated
                """, Encoding.UTF8, "text/plain"), TestContext.Current.CancellationToken);
            var body = (await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).Trim();
            var found = body.Split('\t');
            if (!response.IsSuccessStatusCode || found.Length != 3)
            {
                _unavailable = response.IsSuccessStatusCode
                    ? "the feed holds no Galaxy A51 twin pair sharing a number"
                    : $"the pair could not be looked up: {body}";
            }
            else
            {
                (_handset, _otherRadio, _sharedNumber) = (found[0], found[1], found[2]);
            }
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            _unavailable = $"no analytics store at {Endpoint}: {ex.Message}";
        }
    }

    public ValueTask DisposeAsync()
    {
        _reader.Dispose();
        return ValueTask.CompletedTask;
    }

    private sealed class Factory : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => ClickHouseTestHttp.Client();
    }

    private static Task<RelationshipGraph> ExploreAsync(RelatedKind kind, string identifier) =>
        new ClickHouseAnalyticsStore(
            Options.Create(new ClickHouseOptions
            {
                ConnectionString = "Host=localhost;Port=18123;Database=sqm;Username=sqm_app;Password=sqm_dev",
            }),
            new Factory(),
            NullLogger<ClickHouseAnalyticsStore>.Instance)
        .GetRelationshipsAsync(kind, identifier, new RelationshipSections(true, true, true), TestContext.Current.CancellationToken);

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task A_handset_shows_its_other_radio(bool fromTheOtherRadio)
    {
        if (_unavailable is not null)
        {
            Assert.Skip(_unavailable);
        }

        var (centre, partner) = fromTheOtherRadio ? (_otherRadio, _handset) : (_handset, _otherRadio);
        var graph = await ExploreAsync(RelatedKind.Imei, centre);

        var pair = Assert.Single(graph.Paired);
        Assert.Equal(partner, pair.Imei);
        Assert.Equal("Galaxy A51", pair.MarketingName);
        Assert.InRange(pair.SharedSubscribers, 1, 2);
    }

    [Fact]
    public async Task The_number_they_share_shows_the_pair_as_before()
    {
        if (_unavailable is not null)
        {
            Assert.Skip(_unavailable);
        }

        var graph = await ExploreAsync(RelatedKind.Msisdn, _sharedNumber);

        Assert.Contains(graph.Paired, p => p.Imei == _handset || p.Imei == _otherRadio);
    }
}
