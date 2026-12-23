using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.Models;
using Nook.Api.Services;

namespace Nook.Api.Endpoints;

public static class AuthEndpoints
{
    public sealed record LoginRequest(string? Password, string? Username = null, bool WantToken = false);
    public sealed record SetupRequest(string? HouseholdName, string? DisplayName, string? Username, string? Password, bool WantToken = false);
    public sealed record CodeRequest(string? Code);
    public sealed record JoinRequest(string? Code, string? DisplayName, string? Username, string? Password, bool WantToken = false);
    public sealed record PasswordRequest(string? CurrentPassword, string? NewPassword);

    public static IEndpointRouteBuilder MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/auth");
        group.MapGet("/status", Status);
        group.MapPost("/logout", Logout);
        var limited = group.MapGroup("").RequireRateLimiting(HouseholdLoginExtensions.LoginLimit);
        limited.MapPost("/login", Login);
        limited.MapPost("/setup", Setup);
        limited.MapPost("/code", CheckCode);
        limited.MapPost("/join", Join);
        limited.MapPost("/password", ChangePassword);
        return app;
    }

    private static IResult Fail(string message, int status) => Results.Json(new { message }, statusCode: status);
    private static string Device(HttpContext context) => HouseholdMembers.DescribeDevice(context.Request.Headers.UserAgent.ToString());

    // Packaged apps run on another origin where the cookie is not sent, so they ask for the token.
    private static IResult SignedIn(HttpContext context, string token, bool wantToken)
    {
        context.SetSessionCookie(token);
        context.Response.Headers.CacheControl = "no-store";
        return Results.Ok(new { token = wantToken ? token : null });
    }

    private static async Task<IResult> Status(HouseholdLogin login, HouseholdMembers members, HttpContext context, CancellationToken ct)
    {
        context.Response.Headers.CacheControl = "no-store";
        if (await members.ExistsAsync(ct))
            return Results.Ok(new { mode = "members", required = true, signedIn = context.Member() is not null, name = context.Member()?.DisplayName });
        return Results.Ok(new
        {
            mode = login.Required ? "password" : "open", required = login.Required,
            signedIn = !login.Required || login.IsSignedIn(context.Request)
        });
    }

    private static async Task<IResult> Login(LoginRequest request, HouseholdLogin login, HouseholdMembers members, HttpContext context, CancellationToken ct)
    {
        if (await members.ExistsAsync(ct))
        {
            var session = await members.SignInAsync(request.Username, request.Password, Device(context), DateTime.UtcNow, ct);
            return session is null
                ? Fail("That username or password isn't right.", StatusCodes.Status401Unauthorized)
                : SignedIn(context, session.Token, request.WantToken);
        }
        if (!login.Required) return Results.Ok(new { token = (string?)null });
        return login.PasswordMatches(request.Password)
            ? SignedIn(context, login.Issue(DateTimeOffset.UtcNow), request.WantToken)
            : Fail("That password isn't right.", StatusCodes.Status401Unauthorized);
    }

    private static async Task<IResult> Logout(NookDbContext db, HttpContext context, CancellationToken ct)
    {
        if (context.Member() is { } member &&
            await db.UserSessions.FirstOrDefaultAsync(x => x.Id == member.SessionId, ct) is { } session)
        {
            db.UserSessions.Remove(session);
            try { await db.SaveChangesAsync(ct); }
            catch (DbUpdateException) { /* Signed out elsewhere at the same moment. */ }
        }
        context.ClearSessionCookie();
        return Results.NoContent();
    }

    private static async Task<IResult> Setup(SetupRequest request, HouseholdLogin login, HouseholdMembers members, HttpContext context, CancellationToken ct)
    {
        // With a shared password set, only someone who knows it may become the owner.
        if (!await members.ExistsAsync(ct) && login.Required && !login.IsSignedIn(context.Request))
            return Results.Json(new { message = "Sign in to Nook to continue.", signInRequired = true }, statusCode: StatusCodes.Status401Unauthorized);
        var result = await members.CreateHouseholdAsync(request.HouseholdName, request.DisplayName, request.Username, request.Password,
            Device(context), DateTime.UtcNow, ct);
        return result.Value is null ? Fail(result.Error!, result.Status) : SignedIn(context, result.Value.Token, request.WantToken);
    }

    private static async Task<IResult> CheckCode(CodeRequest request, HouseholdMembers members, NookDbContext db, CancellationToken ct)
    {
        var invite = await members.FindInviteAsync(request.Code, DateTime.UtcNow, ct);
        if (invite is null) return Fail("This code isn't valid any more. Ask the household owner for a new one.", StatusCodes.Status404NotFound);
        var household = await db.Households.AsNoTracking().FirstOrDefaultAsync(x => x.Id == invite.HouseholdId, ct);
        var user = invite.ResetUserId is null ? null
            : await db.AppUsers.AsNoTracking().FirstOrDefaultAsync(x => x.Id == invite.ResetUserId, ct);
        return Results.Ok(new { householdName = household!.Name, resetUsername = user?.Username });
    }

    private static async Task<IResult> Join(JoinRequest request, HouseholdMembers members, HttpContext context, CancellationToken ct)
    {
        var result = await members.RedeemAsync(request.Code, request.DisplayName, request.Username, request.Password,
            Device(context), DateTime.UtcNow, ct);
        return result.Value is null ? Fail(result.Error!, result.Status) : SignedIn(context, result.Value.Token, request.WantToken);
    }

    private static async Task<IResult> ChangePassword(PasswordRequest request, HouseholdMembers members, HttpContext context, CancellationToken ct)
    {
        if (context.Member() is not { } member)
            return Results.Json(new { message = "Sign in to Nook to continue.", signInRequired = true }, statusCode: StatusCodes.Status401Unauthorized);
        if (!await members.PasswordMatchesAsync(member.UserId, request.CurrentPassword, ct))
            return Fail("Your current password isn't right.", StatusCodes.Status400BadRequest);
        if (HouseholdMembers.ValidatePassword(request.NewPassword) is { } error) return Fail(error, StatusCodes.Status400BadRequest);
        await members.SetPasswordAsync(member.UserId, request.NewPassword!, member.SessionId, ct);
        return Results.NoContent();
    }
}
