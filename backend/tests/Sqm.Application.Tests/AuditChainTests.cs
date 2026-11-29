using System.Reflection;
using System.Text;
using System.Text.Json;
using Sqm.Application.Audit;

namespace Sqm.Application.Tests;

/// <summary>The chain's arithmetic and what leaves the server (ADR-028): no database.</summary>
public sealed class AuditChainTests
{
    private static readonly string TwoStepKey = Convert.ToBase64String(Enumerable.Range(1, 32).Select(i => (byte)i).ToArray());
    private static readonly byte[] Key = AuditChain.DeriveKey(TwoStepKey)!;

    private static AuditChainRow Event() => new()
    {
        Source = AuditChainRow.EventSource,
        EntryId = 17039,
        OccurredMicros = 1_795_000_000_123_456,
        ActorUserId = 3,
        Actor = "admin",
        Action = "user.deactivate",
        Category = "user",
        Outcome = "success",
        TargetType = "user",
        TargetId = "1",
        TargetName = "a.person",
        SourceIp = "10.0.0.5",
        UserAgent = "Mozilla/5.0",
        CorrelationId = "0HN7",
        Detail = """{"reason": "left", "sessionsRevoked": 11}""",
    };

    private static AuditChainRow Import() => new()
    {
        Source = AuditChainRow.ImportSource,
        EntryId = 88,
        OccurredMicros = 1_795_000_000_000_001,
        Actor = "operator",
        Action = "import.upload",
        Category = "import",
        Outcome = "success",
        TargetType = "import_job",
        TargetId = "5",
        JobId = 5,
        FileId = 9,
        TacVersionId = null,
        SourceIp = "10.0.0.6",
        CorrelationId = "0HN8",
        Detail = """{"file": "SQM_20261126.csv"}""",
    };

    // ======================================================================= the key

    [Fact]
    public void The_chain_key_comes_from_the_authenticator_key_and_is_not_it()
    {
        Assert.Equal(32, Key.Length);
        Assert.Equal(Key, AuditChain.DeriveKey(TwoStepKey));
        Assert.NotEqual(Convert.FromBase64String(TwoStepKey), Key);
        Assert.Matches("^v1:[0-9a-f]{16}$", AuditChain.KeyId(Key));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("not base64!")]
    [InlineData("c2hvcnQ=")]
    public void Without_a_usable_key_there_is_no_chain(string? configured) =>
        Assert.Null(AuditChain.DeriveKey(configured));

    // ======================================================================= the seal

    [Fact]
    public void A_seal_covers_its_place_in_the_chain_and_the_seal_before_it()
    {
        var seal = AuditChain.Seal(Key, 7, AuditChain.Genesis, Event());

        Assert.True(AuditChain.Matches(Key, 7, AuditChain.Genesis, Event(), seal));
        Assert.False(AuditChain.Matches(Key, 8, AuditChain.Genesis, Event(), seal));
        Assert.False(AuditChain.Matches(Key, 7, new string('1', 64), Event(), seal));
        Assert.False(AuditChain.Matches(new byte[32], 7, AuditChain.Genesis, Event(), seal));
    }

    public static TheoryData<string> EventColumns => new()
    {
        nameof(AuditChainRow.EntryId), nameof(AuditChainRow.OccurredMicros), nameof(AuditChainRow.ActorUserId),
        nameof(AuditChainRow.Actor), nameof(AuditChainRow.Action), nameof(AuditChainRow.Category),
        nameof(AuditChainRow.Outcome), nameof(AuditChainRow.TargetType), nameof(AuditChainRow.TargetId),
        nameof(AuditChainRow.TargetName), nameof(AuditChainRow.SourceIp), nameof(AuditChainRow.UserAgent),
        nameof(AuditChainRow.CorrelationId), nameof(AuditChainRow.Detail),
    };

    [Theory]
    [MemberData(nameof(EventColumns))]
    public void Any_change_to_any_column_of_an_event_breaks_its_seal(string column)
    {
        var seal = AuditChain.Seal(Key, 1, AuditChain.Genesis, Event());

        var changed = Event();
        Change(changed, column);

        Assert.False(AuditChain.Matches(Key, 1, AuditChain.Genesis, changed, seal));
    }

    public static TheoryData<string> ImportColumns => new()
    {
        nameof(AuditChainRow.EntryId), nameof(AuditChainRow.OccurredMicros), nameof(AuditChainRow.Actor),
        nameof(AuditChainRow.Action), nameof(AuditChainRow.JobId), nameof(AuditChainRow.FileId),
        nameof(AuditChainRow.TacVersionId), nameof(AuditChainRow.SourceIp), nameof(AuditChainRow.CorrelationId),
        nameof(AuditChainRow.Detail),
    };

    [Theory]
    [MemberData(nameof(ImportColumns))]
    public void Any_change_to_any_column_of_an_import_entry_breaks_its_seal(string column)
    {
        var seal = AuditChain.Seal(Key, 1, AuditChain.Genesis, Import());

        var changed = Import();
        Change(changed, column);

        Assert.False(AuditChain.Matches(Key, 1, AuditChain.Genesis, changed, seal));
    }

    [Fact]
    public void An_entry_moved_to_the_other_table_is_not_the_same_entry()
    {
        var seal = AuditChain.Seal(Key, 1, AuditChain.Genesis, Event());

        var moved = Event();
        moved.Source = AuditChainRow.ImportSource;

        Assert.False(AuditChain.Matches(Key, 1, AuditChain.Genesis, moved, seal));
    }

    private static void Change(AuditChainRow row, string column)
    {
        var property = typeof(AuditChainRow).GetProperty(column, BindingFlags.Public | BindingFlags.Instance)!;
        var type = Nullable.GetUnderlyingType(property.PropertyType) ?? property.PropertyType;

        object changed = type == typeof(long)
            ? ((long?)property.GetValue(row) ?? 0) + 1
            : type == typeof(string)
                ? column == nameof(AuditChainRow.Detail)
                    ? """{"reason": "stayed", "sessionsRevoked": 11}"""
                    : (string?)property.GetValue(row) + "x"
                : throw new InvalidOperationException(column);

        property.SetValue(row, changed);
    }

    // ======================================================================= what leaves the server

    [Fact]
    public void An_entry_leaves_as_one_json_object_with_its_seal_and_its_detail_as_json()
    {
        var line = AuditChain.Describe(new SealedAuditEntry(42, new string('a', 64), "v1:0011223344556677", Event()));

        using var json = JsonDocument.Parse(line);
        var root = json.RootElement;

        Assert.Equal(42, root.GetProperty("seq").GetInt64());
        Assert.Equal(new string('a', 64), root.GetProperty("mac").GetString());
        Assert.Equal("user.deactivate", root.GetProperty("action").GetString());
        Assert.Equal("2026-11-18T11:06:40.123456Z", root.GetProperty("occurredAt").GetString());
        Assert.Equal(11, root.GetProperty("detail").GetProperty("sessionsRevoked").GetInt32());
        Assert.DoesNotContain('\n', line);
    }

    [Fact]
    public void An_rfc_5424_message_has_its_header_the_chain_sequence_and_the_entry()
    {
        var entry = new SealedAuditEntry(42, new string('a', 64), "v1:0011223344556677", Event());

        var message = SyslogMessage.Format(entry, new SyslogOptions(), "pi-api-1");

        Assert.StartsWith(
            "<109>1 2026-11-18T11:06:40.123456Z pi-api-1 quadrasense - user.deactivate "
            + "[meta sequenceId=\"42\"][origin software=\"Quadrasense\"] {\"seq\":42,",
            message, StringComparison.Ordinal);
    }

    [Fact]
    public void A_failure_or_a_refusal_is_a_warning_and_success_a_notice()
    {
        var failed = Event();
        failed.Outcome = "failure";

        var message = SyslogMessage.Format(
            new SealedAuditEntry(1, new string('a', 64), "k", failed), new SyslogOptions { Facility = 10 }, "h");

        // facility 10 (authpriv) * 8 + severity 4 (warning)
        Assert.StartsWith("<84>1 ", message, StringComparison.Ordinal);
    }

    [Fact]
    public void Json_format_sends_the_entry_alone()
    {
        var entry = new SealedAuditEntry(1, new string('a', 64), "k", Event());

        Assert.Equal(
            AuditChain.Describe(entry),
            SyslogMessage.Format(entry, new SyslogOptions { Format = SyslogFormat.Json }, "h"));
    }

    [Fact]
    public void Octet_counting_counts_bytes_not_characters()
    {
        // Persian in a detail: two bytes a character in UTF-8.
        const string message = "{\"detail\":\"سلام\"}";

        var frame = SyslogMessage.Frame(message, SyslogProtocol.Tls, SyslogFraming.OctetCounting);
        var bytes = Encoding.UTF8.GetByteCount(message);

        Assert.StartsWith($"{bytes} ", Encoding.UTF8.GetString(frame), StringComparison.Ordinal);
        Assert.Equal(bytes + $"{bytes} ".Length, frame.Length);
    }

    [Fact]
    public void Line_feed_framing_ends_each_message_and_udp_sends_it_bare()
    {
        Assert.Equal("m\n"u8.ToArray(), SyslogMessage.Frame("m", SyslogProtocol.Tcp, SyslogFraming.LineFeed));
        Assert.Equal("m"u8.ToArray(), SyslogMessage.Frame("m", SyslogProtocol.Udp, SyslogFraming.OctetCounting));
    }

    [Fact]
    public void A_header_field_holds_no_space_and_nothing_unprintable()
    {
        var odd = Event();
        odd.Action = "user deactivate\u0007";

        var message = SyslogMessage.Format(
            new SealedAuditEntry(1, new string('a', 64), "k", odd), new SyslogOptions(), "a host");

        Assert.Contains(" ahost quadrasense - userdeactivate [meta", message, StringComparison.Ordinal);
    }
}
