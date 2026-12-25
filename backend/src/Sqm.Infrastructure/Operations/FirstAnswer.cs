using System.Diagnostics;
using System.Net.Sockets;
using Npgsql;

namespace Sqm.Infrastructure.Operations;

/// <summary>Waits for a server that does not answer at all yet.</summary>
/// <remarks>
/// A program with one thing to do has one connection to lose. On a cluster a pod's network rules arrive a moment
/// after the pod - about a second on the small Kubernetes of 2026-12-25 - so that connection was refused, the job
/// failed, and the next pod started with the same second. A store may also still be starting. An answer ends the
/// waiting whatever it says: a wrong password or a missing right is not mended by asking again.
/// </remarks>
public static class FirstAnswer
{
    /// <summary>Connects, again and again while nobody answers.</summary>
    /// <param name="connect">Opens the connection, or throws.</param>
    /// <param name="patience">How long silence is borne; after that the last failure is thrown.</param>
    /// <param name="pause">The time between two attempts.</param>
    /// <param name="say">Told why it waits, once for each different reason.</param>
    /// <param name="ct">Cancellation.</param>
    public static async Task WaitAsync(
        Func<CancellationToken, Task> connect, TimeSpan patience, TimeSpan pause, Action<string> say, CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(connect);
        ArgumentNullException.ThrowIfNull(say);

        var start = Stopwatch.GetTimestamp();
        string? said = null;

        while (true)
        {
            try
            {
                await connect(ct).ConfigureAwait(false);
                return;
            }
            catch (Exception ex) when (IsSilence(ex) && Stopwatch.GetElapsedTime(start) < patience)
            {
                if (!string.Equals(said, ex.Message, StringComparison.Ordinal))
                {
                    said = ex.Message;
                    say(ex.Message);
                }
            }

            await Task.Delay(pause, ct).ConfigureAwait(false);
        }
    }

    /// <summary>Whether a failure to connect means that nobody answered, rather than that somebody said no.</summary>
    public static bool IsSilence(Exception? failure) => failure switch
    {
        null => false,
        SocketException or TimeoutException => true,
        // An answer, except this one: "the database system is starting up".
        PostgresException refusal => refusal.SqlState == PostgresErrorCodes.CannotConnectNow,
        _ => IsSilence(failure.InnerException),
    };
}
