using Sqm.Infrastructure.ClickHouse;

namespace Sqm.Integration.Tests;

/// <summary>
/// The HTTP clients the tests hand the ClickHouse stores, built as the application registers its own
/// (<c>Program.cs</c>, <c>ImportWorkerRegistration</c>): one pooled handler shared by every client.
/// </summary>
/// <remarks>
/// <para>
/// ClickHouse.Client asks its factory for a client on every request. Each test class's own factory made a new
/// handler each time, so every statement opened a new TCP connection through Docker Desktop's port forwarding -
/// thousands in a full run - and now and then one was reset ("connection forcibly closed",
/// <c>BindingHistoryTests</c> on 2026-11-29; <c>docs/operations/dedicated-hardware.md</c> §7). The application
/// never did that: <c>IHttpClientFactory</c> shares its handler.
/// </para>
/// <para>
/// Idle connections are dropped after five seconds, below ClickHouse's <c>keep_alive_timeout</c> of ten, as in
/// the application, so a connection the server has already closed is never reused.
/// </para>
/// <para>
/// And a statement whose client gives up is killed, by the application's own <see cref="AbandonedQueryCanceller"/>.
/// Without it a test's statement outran its client's timeout and went on - in the full run of 2026-11-29 one
/// needing 753 CPU-seconds ran two more minutes, until the server ran out of memory - and the next test's
/// statement, run on top of it, failed the same way. The default timeout is the application's, 180 s, above the
/// stores' own 120 s limit on the server; the tests used .NET's 100 s.
/// </para>
/// </remarks>
internal static class ClickHouseTestHttp
{
    private static readonly SocketsHttpHandler Handler = new()
    {
        PooledConnectionLifetime = TimeSpan.FromMinutes(5),
        PooledConnectionIdleTimeout = TimeSpan.FromSeconds(5),
        MaxConnectionsPerServer = 32,

        // The ClickHouse client asks for compressed responses.
        AutomaticDecompression = System.Net.DecompressionMethods.All,
    };

    /// <summary>A client on the shared handler, behind the canceller; disposing it leaves the handler to the others.</summary>
    /// <param name="timeout">The application's 180 s, unless the test says otherwise.</param>
    /// <param name="maxMemoryBytes">
    /// Less memory than the read path gives a statement: a statement that still answers has that much room to grow.
    /// </param>
    public static HttpClient Client(TimeSpan? timeout = null, long? maxMemoryBytes = null) =>
        new(new AbandonedQueryCanceller { InnerHandler = maxMemoryBytes is { } bytes ? new LessMemory(bytes) : Handler }, disposeHandler: false)
        {
            Timeout = timeout ?? TimeSpan.FromSeconds(180),
        };

    private sealed class LessMemory(long bytes) : DelegatingHandler(Handler)
    {
        private const string Cap = "max_memory_usage=500000000";

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            // Not the canceller's own request to kill a statement, which has no cap.
            var uri = request.RequestUri!.AbsoluteUri;
            if (uri.Contains("max_memory_usage", StringComparison.Ordinal))
            {
                Assert.Contains(Cap, uri, StringComparison.Ordinal);
                request.RequestUri = new Uri(uri.Replace(Cap, $"max_memory_usage={bytes}", StringComparison.Ordinal));
            }

            return base.SendAsync(request, cancellationToken);
        }
    }
}
