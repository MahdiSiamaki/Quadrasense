#:project ../backend/src/Sqm.Api/Sqm.Api.csproj
#:property PublishAot=false
// What the monitoring journal adds to API requests on a given disk (docs/operations/monitoring.md).
// It calls the journal as the API does: a write probe at admission, a flushed line at the response.
//   dotnet run tools/journal-timing.cs -c Release -- <a directory on the disk to measure>
// It writes about 2 MB into a new subdirectory and removes only that.
using System.Diagnostics;
using Sqm.Api.Operations;
using Sqm.Application.Operations;

if (args.Length != 1 || !Directory.Exists(args[0]))
{
    Console.Error.WriteLine("usage: dotnet run tools/journal-timing.cs -c Release -- <existing directory>");
    return 2;
}
var dir = Path.Combine(args[0], "journal-timing-" + Guid.NewGuid().ToString("N"));
const int Burst = 40, Rounds = 25;
List<double> admit = [], append = [], whole = [];
try
{
    using var buffer = new MonitoringBuffer(dir, 1L << 30);
    for (var i = 0; i < 50; i++) Request(buffer);
    for (var i = 0; i < 300; i++)
    {
        var watch = Stopwatch.StartNew();
        buffer.TryReserve();
        admit.Add(watch.Elapsed.TotalMilliseconds);
        watch.Restart();
        buffer.Add(Event(), reserved: true);
        append.Add(watch.Elapsed.TotalMilliseconds);
    }
    // About one dashboard: its cards ask at once.
    for (var round = 0; round < Rounds; round++)
    {
        var watch = Stopwatch.StartNew();
        Task.WaitAll(Enumerable.Range(0, Burst).Select(_ => Task.Run(() => Request(buffer))).ToArray());
        whole.Add(watch.Elapsed.TotalMilliseconds);
    }
}
finally
{
    if (Directory.Exists(dir)) Directory.Delete(dir, true);
}
Console.WriteLine(FormattableString.Invariant(
    $"one request: admission p50 {P(admit, 50):F2} ms, p95 {P(admit, 95):F2}; line on disk p50 {P(append, 50):F2} ms, p95 {P(append, 95):F2}"));
Console.WriteLine(FormattableString.Invariant(
    $"{Burst} at once: the last done after p50 {P(whole, 50):F0} ms, p95 {P(whole, 95):F0}"));
return 0;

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
