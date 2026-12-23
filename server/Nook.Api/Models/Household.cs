namespace Nook.Api.Models;

/// <summary>The home whose data this Nook holds. One per server for now.</summary>
public class Household
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public DateTime CreatedAtUtc { get; set; }
}

public class AppUser
{
    public Guid Id { get; set; }
    public string Username { get; set; } = "";
    public string DisplayName { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public DateTime CreatedAtUtc { get; set; }
}

public class HouseholdMember
{
    public const string Owner = "Owner";
    public const string Member = "Member";

    public Guid Id { get; set; }
    public int HouseholdId { get; set; }
    public Guid UserId { get; set; }
    public string Role { get; set; } = Member;
    public DateTime JoinedAtUtc { get; set; }
}

/// <summary>One signed-in device. Only a hash of its token is stored.</summary>
public class UserSession
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string TokenHash { get; set; } = "";
    public string Device { get; set; } = "";
    public DateTime CreatedAtUtc { get; set; }
    public DateTime LastSeenAtUtc { get; set; }
    public DateTime ExpiresAtUtc { get; set; }
}

/// <summary>A single-use code to join the household or, with a user, to choose a new password.</summary>
public class HouseholdInvite
{
    public Guid Id { get; set; }
    public int HouseholdId { get; set; }
    public Guid? ResetUserId { get; set; }
    public string CodeHash { get; set; } = "";
    public DateTime CreatedAtUtc { get; set; }
    public DateTime ExpiresAtUtc { get; set; }
}
