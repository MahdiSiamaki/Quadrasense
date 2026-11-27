using Microsoft.Extensions.Options;
using Sqm.Application.Audit;
using Sqm.Application.Identity;

namespace Sqm.Api.Audit;

/// <summary>
/// The audit chain as this process knows it: its key, the highest seal it has seen, and the latest
/// check (ADR-028).
/// </summary>
/// <remarks>
/// One per process. The highest sequence number seen is what lets a check notice the newest entries
/// removed together with their seals - which the database alone cannot show - so it lives in memory,
/// out of reach of whoever edited the database.
/// </remarks>
public sealed class AuditChainMonitor : IDisposable
{
    private readonly IAuditChainStore _store;
    private readonly SemaphoreSlim _checking = new(1, 1);
    private long _highestSeen;
    private AuditIntegrity? _latest;

    /// <summary>Creates the monitor, deriving the chain key from the authenticator key.</summary>
    public AuditChainMonitor(IAuditChainStore store, IOptions<AuthOptions> auth)
    {
        ArgumentNullException.ThrowIfNull(auth);

        _store = store;
        Key = AuditChain.DeriveKey(auth.Value.TwoStep.SecretKey);
        KeyId = Key is null ? null : AuditChain.KeyId(Key);
    }

    /// <summary>The chain key, or <see langword="null"/> when this server has none.</summary>
    public byte[]? Key { get; }

    /// <summary>Its name.</summary>
    public string? KeyId { get; }

    /// <summary>The highest sequence number this process has seen sealed.</summary>
    public long HighestSeen => Interlocked.Read(ref _highestSeen);

    /// <summary>The latest check this process ran.</summary>
    public AuditIntegrity? Latest => Volatile.Read(ref _latest);

    /// <summary>Notes a sequence number seen.</summary>
    public void Saw(long seq)
    {
        long current;
        do
        {
            current = Interlocked.Read(ref _highestSeen);
            if (seq <= current)
            {
                return;
            }
        }
        while (Interlocked.CompareExchange(ref _highestSeen, seq, current) != current);
    }

    /// <summary>Walks the chain now, one walk at a time; a walk finished moments ago is answered instead.</summary>
    public async Task<AuditIntegrity> VerifyAsync(TimeSpan reuseWithin, CancellationToken ct)
    {
        await _checking.WaitAsync(ct).ConfigureAwait(false);

        try
        {
            if (Latest is { CheckedAt: { } at } recent && DateTimeOffset.UtcNow - at < reuseWithin)
            {
                return recent;
            }

            var result = await _store.VerifyAsync(Key, KeyId, HighestSeen, ct).ConfigureAwait(false);
            Saw(result.Sealed);
            Volatile.Write(ref _latest, result);
            return result;
        }
        finally
        {
            _checking.Release();
        }
    }

    /// <inheritdoc />
    public void Dispose() => _checking.Dispose();
}
