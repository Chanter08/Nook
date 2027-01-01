using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.Models;

namespace Nook.Api.Services;

public sealed record CurrentMember(Guid UserId, Guid SessionId, int HouseholdId, string Username, string DisplayName, string Role, bool Renewed)
{
    public bool IsOwner => Role == HouseholdMember.Owner;
}

public sealed record NewSession(string Token, Guid UserId);
public sealed record MemberResult<T>(T? Value, string? Error = null, int Status = StatusCodes.Status400BadRequest) where T : class;

/// <summary>Remembers that the household exists, and keeps changes to who owns it one at a time.</summary>
public sealed class HouseholdState
{
    public volatile bool Exists;
    public readonly SemaphoreSlim Gate = new(1, 1);
}

/// <summary>Members, their devices and the single-use codes used to join or reset a password.</summary>
public sealed class HouseholdMembers(NookDbContext db, HouseholdState state)
{
    public static readonly TimeSpan SessionLifetime = TimeSpan.FromDays(180);
    public static readonly TimeSpan InviteLifetime = TimeSpan.FromDays(7);
    public static readonly TimeSpan ResetLifetime = TimeSpan.FromHours(24);
    private const string CodeAlphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
    private const string TakenMessage = "That username is already taken.";
    private const string CodeMessage = "This code isn't valid any more. Ask the household owner for a new one.";

    private static readonly PasswordHasher<AppUser> Hasher = new();
    // Checked when a username is unknown, so the answer takes as long as for a real one.
    private static readonly string DummyHash = Hasher.HashPassword(new AppUser(), "nook-unknown-user");

    public async Task<bool> ExistsAsync(CancellationToken ct = default)
    {
        if (!state.Exists && await db.Households.AsNoTracking().AnyAsync(ct)) state.Exists = true;
        return state.Exists;
    }

    public static string Hash(string value) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));

    public static string NewCode()
    {
        var code = RandomNumberGenerator.GetString(CodeAlphabet, 12);
        return $"{code[..4]}-{code[4..8]}-{code[8..]}";
    }

    /// <summary>Accepts codes typed with other spacing, case or look-alike letters.</summary>
    public static string NormalizeCode(string? code) => new((code ?? "").ToUpperInvariant()
        .Where(char.IsAsciiLetterOrDigit).Select(c => c switch { 'O' => '0', 'I' or 'L' => '1', _ => c }).Take(40).ToArray());

    public static string NormalizeUsername(string? username) => (username ?? "").Trim().ToLowerInvariant();

    public static string? ValidateUsername(string? username)
    {
        var value = NormalizeUsername(username);
        return value.Length is >= 3 and <= 30 && value.All(c => char.IsAsciiLetterOrDigit(c) || c is '.' or '_' or '-')
            ? null : "Use 3 to 30 letters, numbers, dots, dashes or underscores for the username.";
    }

    public static string? ValidatePassword(string? password) =>
        password is { Length: >= 8 and <= 200 } && !string.IsNullOrWhiteSpace(password) ? null : "Use a password of 8 to 200 characters.";

    public static string? ValidateName(string? name, string what) =>
        name?.Trim() is { Length: >= 1 and <= 60 } ? null : $"Enter {what} of up to 60 characters.";

    private static string? ValidateAccount(string? displayName, string? username, string? password) =>
        ValidateName(displayName, "a name") ?? ValidateUsername(username) ?? ValidatePassword(password);

    public async Task<CurrentMember?> FindAsync(string? token, DateTime now, CancellationToken ct = default)
    {
        if (string.IsNullOrEmpty(token) || token.Length > 200) return null;
        var hash = Hash(token);
        var session = await db.UserSessions.FirstOrDefaultAsync(x => x.TokenHash == hash, ct);
        if (session is null || session.ExpiresAtUtc <= now) return null;
        var user = await db.AppUsers.AsNoTracking().FirstOrDefaultAsync(x => x.Id == session.UserId, ct);
        var member = await db.HouseholdMembers.AsNoTracking().FirstOrDefaultAsync(x => x.UserId == session.UserId, ct);
        if (user is null || member is null) return null;

        var renew = now - session.LastSeenAtUtc >= TimeSpan.FromDays(1);
        if (renew)
        {
            session.LastSeenAtUtc = now;
            session.ExpiresAtUtc = now + SessionLifetime;
            // The device may be signed out at this very moment; then the renewal is pointless.
            try { await db.SaveChangesAsync(ct); }
            catch (DbUpdateException) { db.ChangeTracker.Clear(); return null; }
        }
        return new CurrentMember(user.Id, session.Id, member.HouseholdId, user.Username, user.DisplayName, member.Role, renew);
    }

    public async Task<MemberResult<NewSession>> CreateHouseholdAsync(string? householdName, string? displayName, string? username,
        string? password, string device, DateTime now, CancellationToken ct = default)
    {
        var error = ValidateName(householdName, "a household name") ?? ValidateAccount(displayName, username, password);
        if (error is not null) return new(null, error);
        await state.Gate.WaitAsync(ct);
        try
        {
            if (await ExistsAsync(ct)) return new(null, "This Nook already has a household.", StatusCodes.Status409Conflict);
            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            var household = new Household { Name = householdName!.Trim(), CreatedAtUtc = now };
            db.Households.Add(household);
            await db.SaveChangesAsync(ct);
            var user = AddUser(household.Id, displayName!, username!, password!, HouseholdMember.Owner, now);
            var token = AddSession(user.Id, device, now);
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            state.Exists = true;
            return new(new NewSession(token, user.Id));
        }
        finally { state.Gate.Release(); }
    }

    public async Task<NewSession?> SignInAsync(string? username, string? password, string device, DateTime now, CancellationToken ct = default)
    {
        if (string.IsNullOrEmpty(password) || password.Length > 200) return null;
        var name = NormalizeUsername(username);
        var user = await db.AppUsers.FirstOrDefaultAsync(x => x.Username == name, ct);
        var check = Hasher.VerifyHashedPassword(user ?? new AppUser(), user?.PasswordHash ?? DummyHash, password);
        if (user is null || check == PasswordVerificationResult.Failed) return null;
        if (check == PasswordVerificationResult.SuccessRehashNeeded) user.PasswordHash = Hasher.HashPassword(user, password);
        await db.UserSessions.Where(x => x.ExpiresAtUtc <= now).ExecuteDeleteAsync(ct);
        var token = AddSession(user.Id, device, now);
        await db.SaveChangesAsync(ct);
        return new NewSession(token, user.Id);
    }

    public async Task<bool> PasswordMatchesAsync(Guid userId, string? password, CancellationToken ct = default)
    {
        var user = await db.AppUsers.AsNoTracking().FirstOrDefaultAsync(x => x.Id == userId, ct);
        return user is not null && password is { Length: > 0 and <= 200 } &&
            Hasher.VerifyHashedPassword(user, user.PasswordHash, password) != PasswordVerificationResult.Failed;
    }

    /// <summary>Changes the password and signs out every device except the given one.</summary>
    public async Task SetPasswordAsync(Guid userId, string password, Guid? keepSession, CancellationToken ct = default)
    {
        var user = (await db.AppUsers.FirstOrDefaultAsync(x => x.Id == userId, ct))!;
        user.PasswordHash = Hasher.HashPassword(user, password);
        var others = await db.UserSessions.Where(x => x.UserId == userId).ToListAsync(ct);
        db.UserSessions.RemoveRange(others.Where(x => x.Id != keepSession));
        db.HouseholdInvites.RemoveRange(await db.HouseholdInvites.Where(x => x.ResetUserId == userId).ToListAsync(ct));
        await db.SaveChangesAsync(ct);
    }

    public async Task<(string Code, HouseholdInvite Invite)> CreateInviteAsync(int householdId, Guid? resetUserId, DateTime now, CancellationToken ct = default)
    {
        await db.HouseholdInvites.Where(x => x.ExpiresAtUtc <= now).ExecuteDeleteAsync(ct);
        // A newer reset code replaces the earlier one for the same person.
        if (resetUserId is not null)
            db.HouseholdInvites.RemoveRange(await db.HouseholdInvites.Where(x => x.ResetUserId == resetUserId).ToListAsync(ct));
        var code = NewCode();
        var invite = new HouseholdInvite
        {
            Id = Guid.NewGuid(), HouseholdId = householdId, ResetUserId = resetUserId, CodeHash = Hash(NormalizeCode(code)),
            CreatedAtUtc = now, ExpiresAtUtc = now + (resetUserId is null ? InviteLifetime : ResetLifetime)
        };
        db.HouseholdInvites.Add(invite);
        await db.SaveChangesAsync(ct);
        return (code, invite);
    }

    public async Task<HouseholdInvite?> FindInviteAsync(string? code, DateTime now, CancellationToken ct = default)
    {
        var hash = Hash(NormalizeCode(code));
        return await db.HouseholdInvites.FirstOrDefaultAsync(x => x.CodeHash == hash && x.ExpiresAtUtc > now, ct);
    }

    /// <summary>Uses a code once: adds a member, or sets a new password for an existing one.</summary>
    public async Task<MemberResult<NewSession>> RedeemAsync(string? code, string? displayName, string? username, string? password,
        string device, DateTime now, CancellationToken ct = default)
    {
        var invite = await FindInviteAsync(code, now, ct);
        if (invite is null) return new(null, CodeMessage, StatusCodes.Status404NotFound);
        var error = invite.ResetUserId is null ? ValidateAccount(displayName, username, password) : ValidatePassword(password);
        if (error is not null) return new(null, error);

        Guid userId;
        db.HouseholdInvites.Remove(invite);
        if (invite.ResetUserId is { } resetId)
        {
            userId = resetId;
            var user = await db.AppUsers.FirstOrDefaultAsync(x => x.Id == resetId, ct);
            if (user is null) return new(null, CodeMessage, StatusCodes.Status404NotFound);
            user.PasswordHash = Hasher.HashPassword(user, password!);
            db.UserSessions.RemoveRange(await db.UserSessions.Where(x => x.UserId == resetId).ToListAsync(ct));
        }
        else
        {
            var name = NormalizeUsername(username);
            if (await db.AppUsers.AnyAsync(x => x.Username == name, ct)) return new(null, TakenMessage, StatusCodes.Status409Conflict);
            userId = AddUser(invite.HouseholdId, displayName!, name, password!, HouseholdMember.Member, now).Id;
        }
        var token = AddSession(userId, device, now);
        // Removing the code and adding the member happen together, so two people cannot share one code.
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException) { return new(null, CodeMessage, StatusCodes.Status404NotFound); }
        catch (DbUpdateException) { return new(null, TakenMessage, StatusCodes.Status409Conflict); }
        return new(new NewSession(token, userId));
    }

    public Task<MemberResult<HouseholdMember>> SetRoleAsync(int householdId, Guid userId, string? role, CancellationToken ct = default) =>
        role is not (HouseholdMember.Owner or HouseholdMember.Member)
            ? Task.FromResult(new MemberResult<HouseholdMember>(null, "Choose owner or member."))
            : ChangeAsync(householdId, userId, role, ct);

    /// <summary>Removes the person, their devices and any reminders sent to those devices.</summary>
    public Task<MemberResult<HouseholdMember>> RemoveAsync(int householdId, Guid userId, CancellationToken ct = default) =>
        ChangeAsync(householdId, userId, null, ct);

    private async Task<MemberResult<HouseholdMember>> ChangeAsync(int householdId, Guid userId, string? role, CancellationToken ct)
    {
        await state.Gate.WaitAsync(ct);
        try
        {
            var member = await db.HouseholdMembers.FirstOrDefaultAsync(x => x.HouseholdId == householdId && x.UserId == userId, ct);
            if (member is null) return new(null, "That person isn't in this household.", StatusCodes.Status404NotFound);
            if (member.Role == HouseholdMember.Owner && role != HouseholdMember.Owner &&
                !await db.HouseholdMembers.AnyAsync(x => x.HouseholdId == householdId && x.UserId != userId && x.Role == HouseholdMember.Owner, ct))
                return new(null, "A household needs an owner. Make someone else an owner first.", StatusCodes.Status409Conflict);
            if (role is not null) member.Role = role;
            else
            {
                db.HouseholdInvites.RemoveRange(await db.HouseholdInvites.Where(x => x.ResetUserId == userId).ToListAsync(ct));
                db.UserSessions.RemoveRange(await db.UserSessions.Where(x => x.UserId == userId).ToListAsync(ct));
                db.FitnessShares.RemoveRange(await db.FitnessShares.Where(x => x.ViewerId == userId).ToListAsync(ct));
                db.HouseholdMembers.Remove(member);
                db.AppUsers.Remove((await db.AppUsers.FirstOrDefaultAsync(x => x.Id == userId, ct))!);
            }
            await db.SaveChangesAsync(ct);
            return new(member);
        }
        finally { state.Gate.Release(); }
    }

    private AppUser AddUser(int householdId, string displayName, string username, string password, string role, DateTime now)
    {
        var user = new AppUser { Id = Guid.NewGuid(), Username = NormalizeUsername(username), DisplayName = displayName.Trim(), CreatedAtUtc = now };
        user.PasswordHash = Hasher.HashPassword(user, password);
        db.AppUsers.Add(user);
        db.HouseholdMembers.Add(new HouseholdMember { Id = Guid.NewGuid(), HouseholdId = householdId, UserId = user.Id, Role = role, JoinedAtUtc = now });
        return user;
    }

    private string AddSession(Guid userId, string device, DateTime now)
    {
        var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        db.UserSessions.Add(new UserSession
        {
            Id = Guid.NewGuid(), UserId = userId, TokenHash = Hash(token), Device = device,
            CreatedAtUtc = now, LastSeenAtUtc = now, ExpiresAtUtc = now + SessionLifetime
        });
        return token;
    }

    /// <summary>A short description such as "Chrome on Windows" for the device list.</summary>
    public static string DescribeDevice(string? agent)
    {
        agent ??= "";
        bool Has(string value) => agent.Contains(value, StringComparison.OrdinalIgnoreCase);
        var system = Has("iPhone") ? "iPhone" : Has("iPad") ? "iPad" : Has("Android") ? "Android" : Has("Windows") ? "Windows"
            : Has("Mac OS") ? "Mac" : Has("Linux") ? "Linux" : null;
        var browser = Has("Edg") ? "Edge" : Has("SamsungBrowser") ? "Samsung Internet" : Has("Firefox") || Has("FxiOS") ? "Firefox"
            : Has("OPR/") ? "Opera" : Has("Chrome") || Has("CriOS") ? "Chrome" : Has("Safari") ? "Safari" : null;
        return (browser, system) switch
        {
            (null, null) => "Unknown device", (null, _) => system!, (_, null) => browser!, _ => $"{browser} on {system}"
        };
    }
}
