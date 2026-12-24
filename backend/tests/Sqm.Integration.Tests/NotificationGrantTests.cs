using Sqm.Application.Identity;
using Sqm.Application.Notifications;
using Sqm.Contracts.Notifications;
using Sqm.Infrastructure.Identity;
using Sqm.Infrastructure.Operations;

namespace Sqm.Integration.Tests;

/// <summary>
/// The tables of operational migration 034 under the application's own role. The stores' rules are proven in
/// NotificationStoreTests and DayNoteStoreTests, which own their database and so prove nothing about grants.
/// </summary>
public sealed class NotificationGrantTests(IdentityFixture fixture) : IClassFixture<IdentityFixture>
{
    [Fact]
    public async Task The_application_may_tell_people_keep_their_choices_and_keep_their_notes()
    {
        if (!fixture.IsAvailable)
        {
            Assert.Skip(fixture.UnavailableReason ?? "no database");
        }

        var ct = TestContext.Current.CancellationToken;
        var notifications = new PostgresNotificationStore(fixture.DataSource);
        var notes = new PostgresDayNoteStore(fixture.DataSource);
        var key = "test:" + Guid.NewGuid().ToString("N");
        var person = await fixture.Users.CreateAsync(
            new NewUser(IdentityFixture.UniqueUsername("bell"), "Test Person", null, null, null, ["viewer"], MustChangePassword: false),
            "Vx9-quiet-owl-lantern", "tests", IdentityFixture.Context, ct);

        try
        {
            // A kind nobody is told, so no bell of this shared database rings for it.
            Assert.Equal(1, await notifications.RaiseAsync([new("test", key, new NotificationFacts(Day: "2026-09-24"), "/imports", DateTimeOffset.UtcNow.AddMinutes(1))], ct));
            Assert.False(Assert.Single(await notifications.ListAsync(person, ["test"], ct)).Read);

            await notifications.MarkReadAsync(person, ["test"], null, ct);
            Assert.True(Assert.Single(await notifications.ListAsync(person, ["test"], ct)).Read);

            await notifications.SaveOffAsync(person, ["test"], ["test"], ct);
            Assert.Empty(await notifications.ListAsync(person, ["test"], ct));
            await notifications.SaveOffAsync(person, ["test"], [], ct);
            Assert.Single(await notifications.ListAsync(person, ["test"], ct));

            var note = await notes.AddAsync(new DateOnly(2026, 1, 1), "Written by a test", person, ct);
            Assert.Contains(await notes.ListAsync(ct), n => n.Id == note);
            Assert.NotNull(await notes.RemoveAsync(note, person, ct));
        }
        finally
        {
            await fixture.ExecuteAsync("DELETE FROM auth.notification WHERE dedupe_key = @key", ("key", key));
            await fixture.DeleteUserAsync(person);
        }
    }
}
