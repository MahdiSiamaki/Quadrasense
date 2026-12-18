using Sqm.Application.DataImport;

using Sqm.Api.Auth;
using Sqm.Application.Identity;

namespace Sqm.Api.Endpoints;

/// <summary>TAC version review and activation.</summary>
/// <remarks>
/// Activation is separated from import for the same reason it is manual: it is the only action
/// in the platform that changes what every user sees. Uploading a TAC file is a Data Operator's
/// job; deciding that the product should believe it is an Administrator's.
/// </remarks>
public static partial class TacEndpoints
{
    /// <summary>The source whose dashboard snapshot the marts are: the daily subscriber files.</summary>
    public const string DashboardSource = "SQM";

    [LoggerMessage(EventId = 1200, Level = LogLevel.Error,
        Message = "TAC version {VersionLabel} was activated in the operational store but the "
                  + "analytics switch failed; reverting the operational record")]
    private static partial void LogAnalyticsSwitchFailed(
        ILogger logger, string versionLabel, Exception exception);

    [LoggerMessage(EventId = 1201, Level = LogLevel.Error,
        Message = "TAC version {VersionLabel} was activated but its integration event could not be written")]
    private static partial void LogEventFailed(ILogger logger, string versionLabel, Exception exception);

    /// <summary>Registers the TAC routes.</summary>
    public static IEndpointRouteBuilder MapTacEndpoints(this IEndpointRouteBuilder app)
    {
        ArgumentNullException.ThrowIfNull(app);

        var group = app.MapGroup("/api/v1/tac-versions").WithTags("TAC")
            .RequireAuthorization(PermissionPolicyProvider.Prefix + Permissions.ImportView);

        group.MapGet("/", ListAsync)
            .WithName("ListTacVersions")
            .WithSummary("Every TAC version, with its diff against the one it would replace.");

        // Activation is an Administrator's decision, not an operator's - decision D4 of the
        // import platform, and the reason the permission is separate from uploading.
        group.MapPost("/{id:long}/activate", ActivateAsync)
            .RequireAuthorization(PermissionPolicyProvider.Prefix + Permissions.TacActivate)
            .WithName("ActivateTacVersion")
            .WithSummary("Makes a version the one the product resolves TACs against.");

        return app;
    }

    private static async Task<IResult> ListAsync(
        IImportJobRepository repository, CancellationToken ct)
    {
        var versions = await repository.ListTacVersionsAsync(ct).ConfigureAwait(false);
        return Results.Ok(versions);
    }

    /// <summary>
    /// Activates a version: PostgreSQL first, then the analytics store.
    /// </summary>
    /// <remarks>
    /// <para>
    /// Two databases have to agree, and there is no transaction spanning them, so the order is
    /// chosen for which failure is survivable. PostgreSQL commits first; if the analytics switch
    /// then fails, the operational record is rolled back and the previous version restored, and
    /// the caller is told plainly that nothing changed.
    /// </para>
    /// <para>
    /// The opposite order — analytics first — would change the manufacturer shown on every
    /// screen before anything recorded that it had happened, and a failure would leave no trace
    /// of why the product started reporting different numbers.
    /// </para>
    /// </remarks>
    private static async Task<IResult> ActivateAsync(
        long id,
        IImportJobRepository repository,
        ITacVersionStore tacStore,
        Sqm.Application.Integration.IIntegrationOutbox outbox,
        HttpContext http,
        ILoggerFactory loggerFactory,
        CancellationToken ct)
    {
        ArgumentNullException.ThrowIfNull(http);
        ArgumentNullException.ThrowIfNull(loggerFactory);

        var actor = http.User.Identity?.Name is { Length: > 0 } name ? name : "anonymous@pre-auth";
        var logger = loggerFactory.CreateLogger("Sqm.Api.TacActivation");

        TacActivationResult? activation;
        try
        {
            activation = await repository.ActivateTacVersionAsync(id, actor, ct).ConfigureAwait(false);
        }
        catch (InvalidOperationException ex)
        {
            return Results.Problem(
                title: "Cannot activate this version",
                detail: ex.Message,
                statusCode: StatusCodes.Status409Conflict);
        }

        if (activation is null)
        {
            return Results.NotFound();
        }

        try
        {
            await tacStore.ActivateAsync(activation.AnalyticsVersionId, ct).ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            LogAnalyticsSwitchFailed(logger, activation.VersionLabel, ex);

            await repository.RevertTacActivationAsync(
                activation.TacVersionId, activation.PreviousTacVersionId, actor,
                $"Analytics activation failed: {ex.Message}", CancellationToken.None)
                .ConfigureAwait(false);

            return Results.Problem(
                title: "Activation failed",
                detail: "The analytics store could not be switched to this version, so nothing "
                    + "was changed. The previously active version is still in effect.",
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }

        // The dashboard marts resolve TACs when they are built, so until they are rebuilt they show
        // the previous version's manufacturers and models. Owed rather than rebuilt here: the
        // rebuild is ~30 minutes of scans, and the worker settles a debt as soon as it is idle -
        // the same path a deferred daily file uses. A rollback is an activation too.
        await repository.MarkDashboardOwedAsync(
            DashboardSource, null, $"TAC version {activation.VersionLabel} activated", ct).ConfigureAwait(false);

        // The integration feed (ADR-024): makes, models and capabilities may have changed for every TAC, so a
        // reader holding device profiles knows to read them again. Written after both stores agree, so a
        // reverted activation publishes nothing. A failure here does not undo an activation that happened;
        // it is logged, and a reader still sees the version in every device model's catalogueVersionId.
        try
        {
            await outbox.AppendAsync(
                Sqm.Application.Integration.IntegrationEventTypes.CatalogueActivated, activation.VersionLabel,
                new
                {
                    versionLabel = activation.VersionLabel,
                    tacVersionId = activation.TacVersionId,
                    replacesVersionLabel = activation.PreviousVersionLabel,
                },
                ct).ConfigureAwait(false);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogEventFailed(logger, activation.VersionLabel, ex);
        }

        await repository.WriteAuditAsync(
            actor, "tac.activate.completed", null, null, activation.TacVersionId,
            http.TraceIdentifier,
            new
            {
                activated = activation.VersionLabel,
                replaced = activation.PreviousVersionLabel,
            },
            ct).ConfigureAwait(false);

        return Results.Ok(new TacActivationResponse(
            activation.TacVersionId,
            activation.VersionLabel,
            activation.PreviousVersionLabel,
            activation.PreviousVersionLabel is null
                ? $"{activation.VersionLabel} is now the active TAC version."
                : $"{activation.VersionLabel} is now active, replacing "
                  + $"{activation.PreviousVersionLabel}. The dashboard is rebuilt with the new "
                  + "mapping as soon as the import worker is idle - about half an hour."));
    }
}

/// <summary>What an activation changed.</summary>
/// <param name="TacVersionId">The version now active.</param>
/// <param name="VersionLabel">Its label.</param>
/// <param name="ReplacedVersionLabel">The version it replaced, if any.</param>
/// <param name="Message">What happened, in plain words.</param>
public sealed record TacActivationResponse(
    long TacVersionId, string VersionLabel, string? ReplacedVersionLabel, string Message)
{
    /// <summary>The message variant. VersionLabel and ReplacedVersionLabel are its values.</summary>
    public string MessageCode => ReplacedVersionLabel is null ? "tac.activated" : "tac.replaced";
}
