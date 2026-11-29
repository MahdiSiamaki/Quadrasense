using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Sqm.Integration.Tests;

/// <summary>
/// A client that keeps cookies the way a browser does and echoes the CSRF token, against a test host.
/// </summary>
/// <remarks>
/// Cookies are handled here rather than by the factory's handler, so that a test can see exactly what
/// the server set (<see cref="SetCookie"/>) - its attributes included.
/// </remarks>
internal sealed class Browser : IDisposable
{
    private readonly HttpClient _client;
    private readonly Dictionary<string, string> _cookies = new(StringComparer.Ordinal);
    private readonly Dictionary<string, string> _setCookies = new(StringComparer.Ordinal);

    public Browser(WebApplicationFactory<Program> host) =>
        _client = host.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = false });

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    /// <summary>The whole Set-Cookie header last received for a cookie.</summary>
    public string SetCookie(string name) => _setCookies[name];

    public Task<HttpResponseMessage> GetAsync(string url) => SendAsync(HttpMethod.Get, url, null);

    public Task<HttpResponseMessage> PostAsync(string url, object body) =>
        SendAsync(HttpMethod.Post, url, body);

    public async Task<HttpResponseMessage> SendAsync(
        HttpMethod method, string url, object? body, IReadOnlyDictionary<string, string>? headers = null)
    {
        using var request = new HttpRequestMessage(method, url);

        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }

        if (_cookies.Count > 0)
        {
            request.Headers.Add(
                "Cookie", string.Join("; ", _cookies.Select(c => $"{c.Key}={c.Value}")));
        }

        if (_cookies.TryGetValue("sqm_csrf", out var csrf))
        {
            request.Headers.Add("X-CSRF-Token", csrf);
        }

        foreach (var (name, value) in headers ?? new Dictionary<string, string>())
        {
            request.Headers.Add(name, value);
        }

        var response = await _client.SendAsync(request, Ct);

        if (response.Headers.TryGetValues("Set-Cookie", out var values))
        {
            foreach (var value in values)
            {
                var pair = value.Split(';')[0].Split('=', 2);
                _cookies[pair[0]] = pair[1];
                _setCookies[pair[0]] = value;
            }
        }

        return response;
    }

    public void Dispose() => _client.Dispose();
}
