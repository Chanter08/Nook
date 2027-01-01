using System.Text.Json;
using Nook.Api.Services;

namespace Nook.Api.Endpoints;

/// <summary>
/// Each member's own fitness log. Someone else's can only be read, at /shared/:id, while that
/// person shares it. Household owners get no exception.
/// </summary>
public static class FitnessEndpoints
{
    /// <summary>User is who the device believes is signed in, so a queued change never lands in another person's log.</summary>
    public sealed record ChangeRequest(Guid User, Dictionary<string, JsonElement>? Set);

    public sealed record ImportRequest(Guid User, List<Workout>? Workouts);

    public static IEndpointRouteBuilder MapFitnessEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/fitness");
        group.MapGet("", Get);
        group.MapGet("/people", People);
        group.MapGet("/shared/{ownerId:guid}", GetShared);
        group.MapPut("/shares/{viewerId:guid}", (Guid viewerId, FitnessLog log, HttpContext context, CancellationToken ct) => Share(viewerId, true, log, context, ct));
        group.MapDelete("/shares/{viewerId:guid}", (Guid viewerId, FitnessLog log, HttpContext context, CancellationToken ct) => Share(viewerId, false, log, context, ct));
        group.MapPatch("/profile", ChangeProfile);
        group.MapPatch("/days/{date}", ChangeDay);
        group.MapGet("/workouts", Workouts);
        group.MapPut("/workouts", Import);
        group.MapDelete("/workouts", RemoveWorkouts);
        return app;
    }

    private static IResult Fail(string message, int status) => Results.Json(new { message }, statusCode: status);
    // Without personal logins there is no "me" to keep a private log for.
    private static IResult NeedsLogin() =>
        Results.Json(new { message = "Fitness needs your own login. Set up your household first.", needsMember = true }, statusCode: StatusCodes.Status403Forbidden);
    private static IResult SomeoneElse() => Fail("Someone else is signed in on this device now.", StatusCodes.Status409Conflict);
    private static IResult Invalid() => Fail("That value can't be saved.", StatusCodes.Status400BadRequest);

    private static async Task<IResult> Get(FitnessLog log, HttpContext context, CancellationToken ct)
    {
        context.Response.Headers.CacheControl = "no-store";
        return context.Member() is { } member ? Results.Ok(await log.GetAsync(member.UserId, ct)) : NeedsLogin();
    }

    private static async Task<IResult> People(FitnessLog log, HttpContext context, CancellationToken ct)
    {
        context.Response.Headers.CacheControl = "no-store";
        return context.Member() is { } member ? Results.Ok(await log.PeopleAsync(member, ct)) : NeedsLogin();
    }

    private static async Task<IResult> GetShared(Guid ownerId, FitnessLog log, HttpContext context, CancellationToken ct)
    {
        context.Response.Headers.CacheControl = "no-store";
        if (context.Member() is not { } member) return NeedsLogin();
        // The same answer whether the log is private or the person does not exist.
        return await log.GetSharedAsync(member, ownerId, ct) is { } shared
            ? Results.Ok(shared) : Fail("This log isn't shared with you.", StatusCodes.Status404NotFound);
    }

    private static async Task<IResult> Share(Guid viewerId, bool on, FitnessLog log, HttpContext context, CancellationToken ct)
    {
        if (context.Member() is not { } member) return NeedsLogin();
        return await log.ShareAsync(member, viewerId, on, DateTime.UtcNow, ct)
            ? Results.NoContent() : Fail("That person isn't in this household.", StatusCodes.Status404NotFound);
    }

    // Imported workouts stay with their owner: /shared never returns them.
    private static async Task<IResult> Workouts(FitnessLog log, HttpContext context, CancellationToken ct)
    {
        context.Response.Headers.CacheControl = "no-store";
        return context.Member() is { } member ? Results.Ok(new { user = member.UserId, workouts = await log.WorkoutsAsync(member.UserId, ct) }) : NeedsLogin();
    }

    private static async Task<IResult> Import(ImportRequest request, FitnessLog log, HttpContext context, CancellationToken ct)
    {
        if (context.Member() is not { } member) return NeedsLogin();
        if (request.User != member.UserId) return SomeoneElse();
        return request.Workouts is { } workouts && await log.ImportAsync(member.UserId, workouts, DateTime.UtcNow, ct)
            ? Results.NoContent() : Fail("Those workouts can't be saved.", StatusCodes.Status400BadRequest);
    }

    private static async Task<IResult> RemoveWorkouts(Guid user, FitnessLog log, HttpContext context, CancellationToken ct)
    {
        if (context.Member() is not { } member) return NeedsLogin();
        if (user != member.UserId) return SomeoneElse();
        await log.RemoveWorkoutsAsync(member.UserId, ct);
        return Results.NoContent();
    }

    private static Task<IResult> ChangeProfile(ChangeRequest request, FitnessLog log, HttpContext context, CancellationToken ct) =>
        ChangeAsync(request, context, (user, set) => log.ChangeProfileAsync(user, set, DateTime.UtcNow, ct));

    private static async Task<IResult> ChangeDay(DateOnly date, ChangeRequest request, FitnessLog log, HttpContext context, CancellationToken ct) =>
        FitnessRules.ValidDate(date, DateOnly.FromDateTime(DateTime.UtcNow))
            ? await ChangeAsync(request, context, (user, set) => log.ChangeDayAsync(user, date, set, DateTime.UtcNow, ct))
            : Invalid();

    private static async Task<IResult> ChangeAsync(ChangeRequest request, HttpContext context,
        Func<Guid, Dictionary<string, JsonElement>, Task<System.Text.Json.Nodes.JsonNode?>> change)
    {
        if (context.Member() is not { } member) return NeedsLogin();
        if (request.User != member.UserId) return SomeoneElse();
        if (request.Set is null || await change(member.UserId, request.Set) is not { } saved) return Invalid();
        return Results.Ok(saved);
    }
}
