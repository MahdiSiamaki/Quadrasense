using System.Collections.Frozen;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Sqm.Application.Identity;
using Sqm.Application.Notes;
using Sqm.Application.Notifications;
using Sqm.Application.Planning;
using Sqm.Contracts.Notifications;
using Sqm.Contracts.Planning;

namespace Sqm.Integration.Tests;

/// <summary>
/// The bell's routes and the notes' (NF-13, NF-17): signed-in people only, each by their own permissions, and
/// a note that names nobody. The real host with the stores stubbed; the stores are proven in
/// NotificationStoreTests and DayNoteStoreTests.
/// </summary>
public sealed class NotificationEndpointTests : IClassFixture<WebApplicationFactory<Program>>, IAsyncDisposable
{
    private readonly WebApplicationFactory<Program> _factory;
    private readonly List<object?[]> _marked = [];
    private readonly List<object?[]> _off = [];
    private readonly List<(DateOnly Day, string Text, long Author)> _written = [];
    private readonly List<AuditEntry> _audit = [];
    private string[] _held = [Permissions.ImportView, Permissions.RiskView];
    private IReadOnlyList<string> _asked = [];

    public NotificationEndpointTests(WebApplicationFactory<Program> factory) =>
        _factory = factory.WithWebHostBuilder(host => host.ConfigureTestServices(services =>
        {
            services.AddSingleton(TestStubs.Create<ISessionStore>((method, _) => method.Name switch
            {
                "ResolveAsync" => Task.FromResult<ResolvedSession?>(new ResolvedSession(
                    Guid.NewGuid(),
                    new AuthenticatedUser(7, "sara", "Sara", false, _held.ToFrozenSet(StringComparer.Ordinal)),
                    DateTimeOffset.UtcNow, DateTimeOffset.UtcNow.AddHours(1), DateTimeOffset.UtcNow.AddHours(1))),
                "TouchAsync" => Task.CompletedTask,
                "DeleteExpiredAsync" => Task.FromResult(0),
                _ => throw new NotSupportedException(method.Name),
            }));
            services.AddSingleton(TestStubs.Create<IAuditLog>((_, args) =>
            {
                if (args[0] is AuditEntry entry)
                {
                    _audit.Add(entry);
                }

                return Task.CompletedTask;
            }));
            services.AddSingleton(TestStubs.Create<INotificationStore>((method, args) => method.Name switch
            {
                "ListAsync" => List((IReadOnlyList<string>)args[1]!),
                "MarkReadAsync" => Keep(_marked, args),
                "GetOffAsync" => Task.FromResult<IReadOnlySet<string>>(new HashSet<string> { "importFailed", "planningReady" }),
                "SaveOffAsync" => Keep(_off, args),
                _ => throw new NotSupportedException(method.Name),
            }));
            services.AddSingleton(TestStubs.Create<IDayNoteStore>((method, args) => method.Name switch
            {
                "ListAsync" => Task.FromResult<IReadOnlyList<DayNote>>(
                    [new(3, new DateOnly(2026, 9, 24), "Two days sent together", 7, "Sara"), new(4, new DateOnly(2026, 3, 21), "Nowruz", 8, "Reza")]),
                "GetCatalogueChangesAsync" => Task.FromResult<IReadOnlyList<CatalogueChange>>([new(2, new DateOnly(2026, 9, 17), "v2026.09.16")]),
                "AddAsync" => Add((DateOnly)args[0]!, (string)args[1]!, (long)args[2]!),
                "RemoveAsync" => Task.FromResult<DateOnly?>((long)args[0]! == 3 && (long)args[1]! == 7 ? new DateOnly(2026, 9, 24) : null),
                _ => throw new NotSupportedException(method.Name),
            }));
            services.AddSingleton(TestStubs.Create<IPlanningReader>((method, _) => method.Name == "GetStatusAsync"
                ? Task.FromResult(new PlanningStatusResponse(
                    true,
                    [Run(5, "2026-10-31", 2), Run(4, "2026-10-28", 2), Run(3, "2026-10-28", 1), Run(2, "2026-10-10", 1), Run(1, null, 1)],
                    null, null, null))
                : throw new NotSupportedException(method.Name)));
        }));

    private static PlanningRunInfo Run(ulong id, string? day, int method) => new(id, (int)id, day, "2026-11-01T00:00:00Z", true, true, method);

    private Task<IReadOnlyList<NotificationInfo>> List(IReadOnlyList<string> kinds)
    {
        _asked = kinds;
        return Task.FromResult<IReadOnlyList<NotificationInfo>>(
        [
            new(12, "riskReady", DateTimeOffset.UtcNow, false, new NotificationFacts(Day: "2026-11-30", N: 31), "/risk"),
            new(11, "dayFlagged", DateTimeOffset.UtcNow, true, new NotificationFacts(Day: "2026-11-30", Checks: ["rows"]), "/quality"),
        ]);
    }

    private static Task Keep(List<object?[]> into, object?[] args)
    {
        into.Add(args);
        return Task.CompletedTask;
    }

    private Task<long> Add(DateOnly day, string text, long author)
    {
        _written.Add((day, text, author));
        return Task.FromResult(9L);
    }

    private async Task<(HttpStatusCode Status, JsonElement Body)> SendAsync(HttpMethod method, string path, object? body = null, bool signedIn = true)
    {
        using var client = _factory.CreateClient();
        using var request = new HttpRequestMessage(method, path);
        if (signedIn)
        {
            request.Headers.Add("Cookie", "sqm_session=sara; sqm_csrf=t");
            request.Headers.Add("X-CSRF-Token", "t");
        }

        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }

        using var response = await client.SendAsync(request, TestContext.Current.CancellationToken);
        var text = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        return (response.StatusCode, text.Length > 0 && text[0] is '{' or '[' ? JsonDocument.Parse(text).RootElement.Clone() : default);
    }

    /// <summary>As in ModelArrivalEndpointTests: each test's host is stopped with the test.</summary>
    public ValueTask DisposeAsync() => _factory.DisposeAsync();

    // ======================================================================= the bell

    [Fact]
    public async Task The_bell_asks_for_the_kinds_the_person_may_be_told_and_counts_what_is_unread()
    {
        var (status, body) = await SendAsync(HttpMethod.Get, "/api/v1/notifications");

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(["feedLate", "feedMissing", "importFailed", "importHeld", "dayFlagged", "riskReady"], _asked);
        Assert.Equal(1, body.GetProperty("unread").GetInt32());

        var first = body.GetProperty("items")[0];
        Assert.Equal((12L, "riskReady", false, "/risk"), (first.GetProperty("id").GetInt64(), first.GetProperty("kind").GetString(), first.GetProperty("read").GetBoolean(), first.GetProperty("to").GetString()));
        Assert.Equal(("2026-11-30", 31), (first.GetProperty("facts").GetProperty("day").GetString(), first.GetProperty("facts").GetProperty("n").GetInt32()));
        Assert.Equal("rows", body.GetProperty("items")[1].GetProperty("facts").GetProperty("checks")[0].GetString());
    }

    [Theory]
    [InlineData("GET", "/api/v1/notifications")]
    [InlineData("GET", "/api/v1/notifications/choices")]
    [InlineData("GET", "/api/v1/notes")]
    public async Task Nobody_is_told_anything_without_signing_in(string method, string path) =>
        Assert.Equal(HttpStatusCode.Unauthorized, (await SendAsync(new HttpMethod(method), path, signedIn: false)).Status);

    [Fact]
    public async Task Some_or_all_are_marked_as_read()
    {
        Assert.Equal(HttpStatusCode.NoContent, (await SendAsync(HttpMethod.Post, "/api/v1/notifications/read", new { ids = new[] { 12, 11 } })).Status);
        Assert.Equal(HttpStatusCode.NoContent, (await SendAsync(HttpMethod.Post, "/api/v1/notifications/read", new { ids = (int[]?)null })).Status);

        Assert.Equal(7L, _marked[0][0]);
        Assert.Equal([12L, 11L], (IReadOnlyList<long>)_marked[0][2]!);
        Assert.Null(_marked[1][2]);
    }

    [Fact]
    public async Task Choices_are_of_the_kinds_the_person_may_be_told()
    {
        var (_, body) = await SendAsync(HttpMethod.Get, "/api/v1/notifications/choices");

        // Planning is off too, and not theirs to see.
        Assert.Equal(
            [("feedLate", true), ("feedMissing", true), ("importFailed", false), ("importHeld", true), ("dayFlagged", true), ("riskReady", true)],
            body.GetProperty("kinds").EnumerateArray().Select(k => (k.GetProperty("kind").GetString()!, k.GetProperty("on").GetBoolean())));

        Assert.Equal(HttpStatusCode.NoContent, (await SendAsync(HttpMethod.Put, "/api/v1/notifications/choices", new { off = new[] { "feedLate" } })).Status);
        Assert.Equal(6, ((IReadOnlyList<string>)_off[0][1]!).Count);
        Assert.Equal(["feedLate"], (IReadOnlyList<string>)_off[0][2]!);

        Assert.Equal(HttpStatusCode.BadRequest, (await SendAsync(HttpMethod.Put, "/api/v1/notifications/choices", new { off = new[] { "everything" } })).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await SendAsync(HttpMethod.Put, "/api/v1/notifications/choices", new { })).Status);
        Assert.Single(_off);
    }

    // ======================================================================= notes

    [Fact]
    public async Task Everyone_reads_the_notes_and_the_product_adds_its_own()
    {
        _held = [Permissions.DashboardView];

        var (status, body) = await SendAsync(HttpMethod.Get, "/api/v1/notes");

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(
            [
                ("2026-03-21", "person", "Nowruz", "Reza", false),
                ("2026-09-17", "gsmaVersion", null, null, false),
                ("2026-09-24", "person", "Two days sent together", "Sara", true),
                // The first day of the second way of counting, though that day was first counted the first way.
                ("2026-10-28", "countingMethod", null, null, false),
            ],
            body.EnumerateArray().Select(n => (
                n.GetProperty("day").GetString()!, n.GetProperty("kind").GetString()!, n.GetProperty("text").GetString(),
                n.GetProperty("author").GetString(), n.GetProperty("mine").GetBoolean())));
        Assert.Equal("v2026.09.16", body[1].GetProperty("facts").GetProperty("version").GetString());

        var ids = body.EnumerateArray().Select(n => n.GetProperty("id").GetInt64()).ToArray();
        Assert.Equal(4, ids.Distinct().Count());
        Assert.True(ids[1] < 0 && ids[3] < 0);
    }

    [Fact]
    public async Task Writing_and_removing_a_note_take_the_permission()
    {
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Post, "/api/v1/notes", new { day = "2026-11-20", text = "The campaign began" })).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(HttpMethod.Delete, "/api/v1/notes/3")).Status);
        Assert.Empty(_written);

        _held = [Permissions.NoteWrite];
        var (status, body) = await SendAsync(HttpMethod.Post, "/api/v1/notes", new { day = "2026-11-20", text = "  The campaign\n began " });
        Assert.Equal((HttpStatusCode.Created, 9), (status, body.GetProperty("id").GetInt32()));
        Assert.Equal((new DateOnly(2026, 11, 20), "The campaign began", 7L), Assert.Single(_written));

        Assert.Equal(HttpStatusCode.NoContent, (await SendAsync(HttpMethod.Delete, "/api/v1/notes/3")).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await SendAsync(HttpMethod.Delete, "/api/v1/notes/4")).Status);

        // The trail names the note and its day, never what it said.
        var trail = _audit.Where(a => a.TargetType == "note").ToList();
        Assert.Equal([("note.add", "9"), ("note.remove", "3")], trail.Select(a => (a.Action, a.TargetId!)));
        Assert.All(trail, a => Assert.Equal(["day"], a.Detail!.Keys));
    }

    [Fact]
    public async Task A_note_needs_a_day_that_has_come_and_a_few_words_that_name_nobody()
    {
        _held = [Permissions.NoteWrite];
        var tomorrow = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(1);

        foreach (var (day, text, title) in new (string?, string?, string)[]
        {
            (null, "The campaign began", "Choose a day"),
            (tomorrow.AddDays(1).ToString("yyyy-MM-dd"), "The campaign began", "Choose a day"),
            ("2026-11-20", "ab", "Say what happened"),
            ("2026-11-20", null, "Say what happened"),
            ("2026-11-20", new string('a', 121), "Say what happened"),
            ("2026-11-20", "Asked by 0912 000 1234", "A note names nobody"),
        })
        {
            var (status, body) = await SendAsync(HttpMethod.Post, "/api/v1/notes", new { day, text });
            Assert.Equal((HttpStatusCode.BadRequest, title), (status, body.GetProperty("title").GetString()));
        }

        Assert.Empty(_written);

        // The day has already turned in Tehran while the server's has not.
        Assert.Equal(HttpStatusCode.Created, (await SendAsync(HttpMethod.Post, "/api/v1/notes", new { day = tomorrow.ToString("yyyy-MM-dd"), text = new string('a', 120) })).Status);
    }
}
