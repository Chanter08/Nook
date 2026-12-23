using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.Models;
using Nook.Api.Services;

namespace Nook.Api.Endpoints;

/// <summary>Who is in the household. Everyone can look; only owners can change other people.</summary>
public static class MemberEndpoints
{
    public sealed record NameRequest(string? Name);
    public sealed record RoleRequest(string? Role);

    public static IEndpointRouteBuilder MapMemberEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/members").AddEndpointFilter(async (context, next) =>
            context.HttpContext.Member() is null ? Fail("Set up your household first.", StatusCodes.Status404NotFound) : await next(context));
        group.MapGet("", Get);
        group.MapPut("/me", RenameMe);
        group.MapDelete("/devices/{id:guid}", SignOutDevice);
        group.MapDelete("/{id:guid}", Remove);

        var owners = group.MapGroup("").AddEndpointFilter(async (context, next) =>
            context.HttpContext.Member()!.IsOwner ? await next(context) : Fail("Only a household owner can do this.", StatusCodes.Status403Forbidden));
        owners.MapPut("/household", RenameHousehold);
        owners.MapPost("/invites", Invite);
        owners.MapDelete("/invites/{id:guid}", CancelInvite);
        owners.MapPost("/{id:guid}/reset", Reset);
        owners.MapPut("/{id:guid}/role", SetRole);
        return app;
    }

    private static IResult Fail(string message, int status) => Results.Json(new { message }, statusCode: status);

    private static async Task<IResult> Get(NookDbContext db, HttpContext context, CancellationToken ct)
    {
        var me = context.Member()!;
        var now = DateTime.UtcNow;
        var household = await db.Households.AsNoTracking().FirstOrDefaultAsync(x => x.Id == me.HouseholdId, ct);
        var members = await db.HouseholdMembers.AsNoTracking().Where(x => x.HouseholdId == me.HouseholdId)
            .Join(db.AppUsers.AsNoTracking(), member => member.UserId, user => user.Id,
                (member, user) => new { user.Id, user.DisplayName, user.Username, member.Role, member.JoinedAtUtc })
            .ToListAsync(ct);
        var invites = me.IsOwner
            ? await db.HouseholdInvites.AsNoTracking()
                .Where(x => x.HouseholdId == me.HouseholdId && x.ExpiresAtUtc > now).OrderBy(x => x.CreatedAtUtc)
                .Select(x => new { x.Id, x.ExpiresAtUtc, x.ResetUserId }).ToListAsync(ct)
            : [];
        var devices = await db.UserSessions.AsNoTracking().Where(x => x.UserId == me.UserId && x.ExpiresAtUtc > now)
            .OrderByDescending(x => x.LastSeenAtUtc)
            .Select(x => new { x.Id, x.Device, x.LastSeenAtUtc, IsCurrent = x.Id == me.SessionId }).ToListAsync(ct);
        return Results.Ok(new
        {
            householdName = household!.Name, me = me.UserId, isOwner = me.IsOwner,
            members = members.OrderBy(x => x.JoinedAtUtc), invites, devices
        });
    }

    private static async Task<IResult> RenameHousehold(NameRequest request, NookDbContext db, HttpContext context, CancellationToken ct)
    {
        if (HouseholdMembers.ValidateName(request.Name, "a household name") is { } error) return Results.BadRequest(new { message = error });
        var id = context.Member()!.HouseholdId;
        (await db.Households.FirstOrDefaultAsync(x => x.Id == id, ct))!.Name = request.Name!.Trim();
        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }

    private static async Task<IResult> RenameMe(NameRequest request, NookDbContext db, HttpContext context, CancellationToken ct)
    {
        if (HouseholdMembers.ValidateName(request.Name, "a name") is { } error) return Results.BadRequest(new { message = error });
        var id = context.Member()!.UserId;
        var user = (await db.AppUsers.FirstOrDefaultAsync(x => x.Id == id, ct))!;
        var (before, after) = (user.DisplayName, request.Name!.Trim());
        user.DisplayName = after;
        // Chores store the name of who does them, so keep this person's chores theirs.
        if (!await db.AppUsers.AnyAsync(x => x.Id != id && x.DisplayName == before, ct))
            foreach (var chore in await db.Chores.Where(x => x.AssignedTo == before).ToListAsync(ct)) chore.AssignedTo = after;
        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }

    private static async Task<IResult> SignOutDevice(Guid id, NookDbContext db, HttpContext context, CancellationToken ct)
    {
        var userId = context.Member()!.UserId;
        var session = await db.UserSessions.FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId, ct);
        if (session is null) return Results.NoContent();
        db.UserSessions.Remove(session);
        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }

    private static async Task<IResult> Invite(HouseholdMembers members, NookDbContext db, HttpContext context, CancellationToken ct)
    {
        var (householdId, now) = (context.Member()!.HouseholdId, DateTime.UtcNow);
        if (await db.HouseholdInvites.CountAsync(x => x.HouseholdId == householdId && x.ResetUserId == null && x.ExpiresAtUtc > now, ct) >= 10)
            return Fail("There are already 10 open invites. Cancel one first.", StatusCodes.Status409Conflict);
        var (code, invite) = await members.CreateInviteAsync(householdId, null, now, ct);
        return Results.Ok(new { invite.Id, code, invite.ExpiresAtUtc });
    }

    private static async Task<IResult> CancelInvite(Guid id, NookDbContext db, HttpContext context, CancellationToken ct)
    {
        var householdId = context.Member()!.HouseholdId;
        var invite = await db.HouseholdInvites.FirstOrDefaultAsync(x => x.Id == id && x.HouseholdId == householdId, ct);
        if (invite is null) return Results.NoContent();
        db.HouseholdInvites.Remove(invite);
        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }

    private static async Task<IResult> Reset(Guid id, HouseholdMembers members, NookDbContext db, HttpContext context, CancellationToken ct)
    {
        var householdId = context.Member()!.HouseholdId;
        if (!await db.HouseholdMembers.AnyAsync(x => x.HouseholdId == householdId && x.UserId == id, ct))
            return Fail("That person isn't in this household.", StatusCodes.Status404NotFound);
        var (code, invite) = await members.CreateInviteAsync(householdId, id, DateTime.UtcNow, ct);
        return Results.Ok(new { invite.Id, code, invite.ExpiresAtUtc });
    }

    private static async Task<IResult> SetRole(Guid id, RoleRequest request, HouseholdMembers members, HttpContext context, CancellationToken ct)
    {
        var result = await members.SetRoleAsync(context.Member()!.HouseholdId, id, request.Role, ct);
        return result.Value is null ? Fail(result.Error!, result.Status) : Results.NoContent();
    }

    private static async Task<IResult> Remove(Guid id, HouseholdMembers members, HttpContext context, CancellationToken ct)
    {
        var me = context.Member()!;
        if (!me.IsOwner && id != me.UserId) return Fail("Only a household owner can remove someone else.", StatusCodes.Status403Forbidden);
        var result = await members.RemoveAsync(me.HouseholdId, id, ct);
        if (result.Value is null) return Fail(result.Error!, result.Status);
        if (id == me.UserId) context.ClearSessionCookie();
        return Results.NoContent();
    }
}
