using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Sqm.Application.Planning;
using Sqm.Contracts.Dashboard;
using Sqm.Contracts.Planning;
using Sqm.Infrastructure.ClickHouse;

namespace Sqm.Integration.Tests;

/// <summary>
/// The dashboard's physical phones are the Planning page's, for the whole network and for every filter the two
/// have in common, and a filter only the dashboard has is answered by the same rule.
/// </summary>
/// <remarks>
/// Real data, as the API's user, over the newest published run. Skips, saying so, without the database or
/// before a run has counted phones (analytics migration 040).
/// </remarks>
[Collection("clickhouse-scratch")]
public sealed class PhysicalPhonesRealDataTests : IAsyncLifetime
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private readonly ClickHousePlanningReader _planning;
    private readonly ClickHouseAnalyticsStore _store;
    private string? _unavailable;

    public PhysicalPhonesRealDataTests()
    {
        var options = Options.Create(new ClickHouseOptions
        {
            ConnectionString = "Host=localhost;Port=18123;Database=sqm;Username=sqm_app;Password=sqm_dev",
        });
        _planning = new ClickHousePlanningReader(options, new Factory());
        _store = new ClickHouseAnalyticsStore(options, new Factory(), NullLogger<ClickHouseAnalyticsStore>.Instance);
    }

    public async ValueTask InitializeAsync()
    {
        try
        {
            if ((await _planning.GetSlotsAsync(null, PlanningFilter.None, Ct))?.Phones is null)
            {
                _unavailable = "no published planning run has counted phones yet";
            }
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            _unavailable = $"no analytics store: {ex.Message}";
        }
    }

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    private sealed class Factory : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => ClickHouseTestHttp.Client();
    }

    private async Task<PlanningPhones> OnThePageAsync(PlanningFilter filter) =>
        (await _planning.GetSlotsAsync(null, filter, Ct))!.Phones!;

    [Theory]
    [InlineData(null, null)]
    [InlineData("Samsung", null)]
    [InlineData(null, "Smartphone")]
    [InlineData("Xiaomi", "Smartphone")]
    [InlineData("Apple", null)]
    public async Task The_dashboard_and_the_planning_page_count_the_same_phones(string? vendor, string? deviceType)
    {
        Assert.SkipWhen(_unavailable is not null, _unavailable ?? string.Empty);

        var page = await OnThePageAsync(new PlanningFilter(vendor, null, deviceType));
        var card = await _store.GetKpiSummaryAsync(new DashboardFilter(VendorCanonical: vendor, DeviceType: deviceType), Ct);

        Assert.True(page.Phones > 0 && page.Phones <= page.Handsets);
        Assert.Equal(page.Phones, card.PhysicalPhones);
        Assert.Equal(Math.Round((double)page.Handsets / page.Phones, 3), card.ImeisPerPhone);
    }

    [Fact]
    public async Task One_side_of_a_pair_alone_is_one_handset_of_its_phone()
    {
        Assert.SkipWhen(_unavailable is not null, _unavailable ?? string.Empty);

        // A Galaxy A51 has its two IMEIs in two TACs. Either alone is a phone each; the vendor holds both.
        var alone = await _store.GetKpiSummaryAsync(new DashboardFilter(Tac: "35446411"), Ct);
        Assert.Equal(1.0, alone.ImeisPerPhone);
        Assert.True(alone.PhysicalPhones > 0);

        var samsung = await _store.GetKpiSummaryAsync(new DashboardFilter(VendorCanonical: "Samsung"), Ct);
        Assert.InRange(samsung.ImeisPerPhone!.Value, 1.05, 1.95);
    }

    [Fact]
    public async Task What_no_phone_has_leaves_the_figure_out_and_nothing_chosen_is_none()
    {
        Assert.SkipWhen(_unavailable is not null, _unavailable ?? string.Empty);

        // Nothing has this vendor: no phones, and no share of nothing.
        var nobody = await _store.GetKpiSummaryAsync(new DashboardFilter(VendorCanonical: "No such vendor"), Ct);
        Assert.Equal(0, nobody.PhysicalPhones);
        Assert.Null(nobody.ImeisPerPhone);

        // The rows with no handset are on no phone, counted or not.
        var counted = await _store.GetKpiSummaryAsync(new DashboardFilter(), Ct);
        var everything = await _store.GetKpiSummaryAsync(new DashboardFilter(IncludeUnknownDevice: true), Ct);
        Assert.Equal(counted.PhysicalPhones, everything.PhysicalPhones);
    }
}
