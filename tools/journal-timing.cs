#:project ../backend/src/Sqm.Api/Sqm.Api.csproj
#:property PublishAot=false
// What the monitoring journal adds to API requests on a given disk (docs/operations/monitoring.md).
// It calls the journal as the API does, a write probe at admission and a flushed line at the response,
// twice: with nothing draining it, as while PostgreSQL is down, and with the writer draining it into a
// store that answers at once.
//   dotnet run tools/journal-timing.cs -c Release -- <a directory on the disk to measure>
// It writes a few megabytes into new subdirectories and removes only those.
using System.Diagnostics;
using Microsoft.Extensions.Logging.Abstractions;
using Sqm.Api.Operations;
using Sqm.Application.Operations;

if (args.Length != 1 || !Directory.Exists(args[0]))
{
    Console.Error.WriteLine("usage: dotnet run tools/journal-timing.cs -c Release -- <existing directory>");
    return 2;
}
foreach (var draining in new[] { false, true })
{
    var dir = Path.Combine(args[0], "journal-timing-" + Guid.NewGuid().ToString("N"));
    try
    {
        Console.WriteLine(await Time(dir, draining));
    }
    finally
    {
        if (Directory.Exists(dir)) Directory.Delete(dir, true);
    }
}
return 0;

static async Task<string> Time(string dir, bool draining)
{
    const int Burst = 40, Rounds = 25;
    List<double> admit = [], append = [], whole = [];
    using var buffer = new MonitoringBuffer(dir, 1L << 30);
    using var writer = draining
        ? new MonitoringWriter(buffer, new Store(), TimeProvider.System, NullLogger<MonitoringWriter>.Instance)
        : null;
    if (writer != null) await writer.StartAsync(default);
    for (var i = 0; i < 50; i++) Request(buffer);
    for (var i = 0; i < 300; i++)
    {
        var watch = Stopwatch.StartNew();
        if (!buffer.TryReserve()) throw new IOException("The journal refused a request.");
        admit.Add(watch.Elapsed.TotalMilliseconds);
        watch.Restart();
        if (!buffer.Add(Event(), reserved: true)) throw new IOException("The journal did not keep a line.");
        append.Add(watch.Elapsed.TotalMilliseconds);
    }
    // About one dashboard: its cards ask at once.
    for (var round = 0; round < Rounds; round++)
    {
        var watch = Stopwatch.StartNew();
        await Task.WhenAll(Enumerable.Range(0, Burst).Select(_ => Task.Run(() => Request(buffer))));
        whole.Add(watch.Elapsed.TotalMilliseconds);
    }
    if (writer != null) await writer.StopAsync(default);
    return FormattableString.Invariant($"""
        {(draining ? "writer draining" : "nothing draining")}:
          one request: admission p50 {P(admit, 50):F2} ms, p95 {P(admit, 95):F2}; its line on disk p50 {P(append, 50):F2} ms, p95 {P(append, 95):F2}
          {Burst} at once: the last done after p50 {P(whole, 50):F0} ms, p95 {P(whole, 95):F0}
        """);
}

static void Request(MonitoringBuffer buffer)
{
    if (!buffer.TryReserve() || !buffer.Add(Event(), reserved: true)) throw new IOException("The journal refused a request.");
}

static OperationalEvent Event() => new(Guid.NewGuid(), DateTimeOffset.UtcNow, "http", "info",
    "GET /api/v1/dashboard/vendor-movement", "GET", 200, 12, "0HN8ABCDEF:00000001", "4b6f0e1e2c");

static double P(List<double> values, int percent)
{
    var sorted = values.Order().ToList();
    return sorted[Math.Clamp((int)Math.Ceiling(percent / 100.0 * sorted.Count) - 1, 0, sorted.Count - 1)];
}

sealed class Store : IMonitoringWriter
{
    public Task AppendAsync(Guid instance, IReadOnlyList<OperationalEvent> events, IReadOnlyList<ResourceReading> samples,
        CancellationToken ct) => Task.CompletedTask;
}
