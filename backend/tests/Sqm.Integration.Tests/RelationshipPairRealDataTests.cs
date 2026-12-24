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
/// Two models whose two IMEIs are one serial in two TACs. The Galaxy A51 is the one that found the scheme
/// (docs/architecture/14-relationship-explorer.md), with its TACs a hundred apart; until 2026-10-19 a search
/// by either of its IMEIs showed no pair. The Galaxy A54's are nowhere near each other, and no pair was
/// found for it at all before a model's distance was learned (ADR-037).
/// </para>
/// <para>
/// Real data, as the API's user. The pair is found in the data rather than named here: the
/// repository is public, and no subscriber's identifiers belong in it. Skips, saying so, without
/// the database, before a planning run has learned the pairs, or if the feed holds no such pair sharing a
/// number - the data moves, and this does not invent it.
/// </para>
/// </remarks>
[Collection("clickhouse-scratch")]
public sealed class RelationshipPairRealDataTests : IDisposable
{
    private const string Endpoint = "http://localhost:18123/";

    private readonly HttpClient _reader = ClickHouseTestHttp.Client(TimeSpan.FromMinutes(1));

    public RelationshipPairRealDataTests() =>
        _reader.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
            "Basic", Convert.ToBase64String(Encoding.UTF8.GetBytes("sqm_app:sqm_dev")));

    public void Dispose() => _reader.Dispose();

    /// <summary>A phone of the model with both IMEIs on one number, and no more than two, as a dual-SIM phone has.</summary>
    private async Task<(string Lower, string Higher, string Number)> FindAsync(string tac, string otherTac)
    {
        try
        {
            var learned = await QueryAsync("EXISTS TABLE sqm.planning_imei_pair") == "1"
                ? await QueryAsync($"""
                    SELECT count() FROM sqm.planning_imei_pair WHERE tac = '{tac}' AND other_tac = '{otherTac}'
                      AND run_id = (SELECT max(run_id) FROM sqm.planning_run FINAL WHERE state = 'published')
                    """)
                : "0";
            Assert.SkipWhen(learned == "0", $"no published planning run has learned the pair of TACs {tac} and {otherTac}");

            // Two short ranges of the table's key, one per TAC.
            var found = (await QueryAsync($"""
                SELECT a.imei, b.imei, toString(min(a.msisdn))
                FROM (SELECT imei, msisdn FROM sqm.binding_by_imei FINAL
                      WHERE imei >= '{tac}' AND imei < '{Next(tac)}' AND length(imei) = 14) AS a
                INNER JOIN (SELECT imei, msisdn FROM sqm.binding_by_imei FINAL
                      WHERE imei >= '{otherTac}' AND imei < '{Next(otherTac)}' AND length(imei) = 14) AS b
                    ON substring(a.imei, 9) = substring(b.imei, 9) AND a.msisdn = b.msisdn
                GROUP BY a.imei, b.imei
                HAVING uniqExact(a.msisdn) <= 2
                ORDER BY a.imei
                LIMIT 1
                FORMAT TabSeparated
                """)).Split('\t');
            Assert.SkipWhen(found.Length != 3, $"the feed holds no pair of TACs {tac} and {otherTac} sharing a number");
            return (found[0], found[1], found[2]);
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            Assert.Skip($"no analytics store at {Endpoint}: {ex.Message}");
            throw;
        }
    }

    private static string Next(string tac) =>
        (int.Parse(tac, System.Globalization.CultureInfo.InvariantCulture) + 1).ToString(System.Globalization.CultureInfo.InvariantCulture);

    private async Task<string> QueryAsync(string sql)
    {
        using var response = await _reader.PostAsync(
            Endpoint, new StringContent(sql, Encoding.UTF8, "text/plain"), TestContext.Current.CancellationToken);
        var body = (await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).Trim();
        return response.IsSuccessStatusCode ? body : throw new InvalidOperationException($"ClickHouse refused: {body}");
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
    [InlineData("35446411", "35446511", "Galaxy A51")]
    [InlineData("35004012", "35705938", "Galaxy A54 5g")]
    public async Task A_handset_shows_its_other_radio_from_either_end_and_from_the_number(string tac, string otherTac, string model)
    {
        var (lower, higher, number) = await FindAsync(tac, otherTac);

        foreach (var (centre, partner) in new[] { (lower, higher), (higher, lower) })
        {
            var pair = Assert.Single((await ExploreAsync(RelatedKind.Imei, centre)).Paired);
            Assert.Equal((partner, model, "twinTac"), (pair.Imei, pair.MarketingName, pair.Rule));
            Assert.InRange(pair.SharedSubscribers, 1, 2);
            Assert.True(pair.PhonesLearned >= 3);
        }

        Assert.Contains((await ExploreAsync(RelatedKind.Msisdn, number)).Paired, p => p.Imei == lower || p.Imei == higher);
    }
}
