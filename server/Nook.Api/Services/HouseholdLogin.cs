using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.RateLimiting;

namespace Nook.Api.Services;

/// <summary>
/// One optional shared password (Auth:Password, NOOK_PASSWORD in .env), used until a household
/// with its own members is set up. See HouseholdMembers for the logins that replace it.
/// Without either, Nook relies on the private network alone.
/// Sessions are signed with a key derived from the password: they survive deployments
/// without server storage, and changing the password signs every device out.
/// </summary>
public sealed class HouseholdLogin
{
    public const string CookieName = "nook-session";
    public static readonly TimeSpan Lifetime = TimeSpan.FromDays(180);

    private readonly byte[]? _key;

    public HouseholdLogin(IConfiguration configuration)
    {
        var password = configuration["Auth:Password"];
        if (!string.IsNullOrWhiteSpace(password)) _key = Derive(password);
    }

    public bool Required => _key is not null;

    public bool PasswordMatches(string? password) =>
        _key is not null && !string.IsNullOrEmpty(password) && password.Length <= 200 &&
        CryptographicOperations.FixedTimeEquals(Derive(password), _key);

    public string Issue(DateTimeOffset now)
    {
        var expires = (now + Lifetime).ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture);
        return expires + "." + Sign(expires);
    }

    public bool IsValid(string? token, DateTimeOffset now)
    {
        var parts = token?.Split('.');
        if (_key is null || parts is not { Length: 2 } ||
            !long.TryParse(parts[0], NumberStyles.None, CultureInfo.InvariantCulture, out var expires) ||
            expires <= now.ToUnixTimeSeconds()) return false;
        return CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(parts[1]), Encoding.UTF8.GetBytes(Sign(parts[0])));
    }

    public static string? ReadToken(HttpRequest request)
    {
        var header = request.Headers.Authorization.ToString();
        return header.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase)
            ? header["Bearer ".Length..].Trim()
            : request.Cookies[CookieName];
    }

    public bool IsSignedIn(HttpRequest request) => IsValid(ReadToken(request), DateTimeOffset.UtcNow);

    /// <summary>
    /// Health and login stay open. Push routes that check their own device token stay open too,
    /// so background token refresh on phones keeps working; browser registration does not.
    /// </summary>
    public static bool NeedsSession(PathString path)
    {
        if (!path.StartsWithSegments("/api") || path.StartsWithSegments("/api/auth")) return false;
        if (path.StartsWithSegments("/api/push/native")) return false;
        return !path.StartsWithSegments("/api/push/subscriptions", out var rest) || !rest.HasValue || rest == "/";
    }

    /// <summary>With members, a new phone must be signed in before it can ask for reminders.</summary>
    public static bool NeedsMember(string method, PathString path) => NeedsSession(path) ||
        (HttpMethods.IsPost(method) && path.StartsWithSegments("/api/push/native"));

    private string Sign(string value) =>
        Convert.ToHexString(HMACSHA256.HashData(_key!, Encoding.UTF8.GetBytes(value)));

    private static byte[] Derive(string password) => Rfc2898DeriveBytes.Pbkdf2(
        password, "nook-household-login-v1"u8, 100_000, HashAlgorithmName.SHA256, 32);
}

public static class HouseholdLoginExtensions
{
    public const string LoginLimit = "household-login";
    private const string MemberKey = "nook-member";

    public static IServiceCollection AddHouseholdLogin(this IServiceCollection services)
    {
        services.AddSingleton<HouseholdLogin>();
        services.AddSingleton<HouseholdState>();
        services.AddScoped<HouseholdMembers>();
        return services.AddRateLimiter(options =>
        {
            options.AddFixedWindowLimiter(LoginLimit, limit =>
            {
                limit.PermitLimit = 10;
                limit.Window = TimeSpan.FromMinutes(1);
            });
            options.OnRejected = async (context, ct) =>
            {
                context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
                await context.HttpContext.Response.WriteAsJsonAsync(
                    new { message = "Too many attempts. Wait a minute and try again." }, ct);
            };
        });
    }

    /// <summary>The signed-in member, or null when signed out or before a household is set up.</summary>
    public static CurrentMember? Member(this HttpContext context) => context.Items[MemberKey] as CurrentMember;

    public static void UseHouseholdLogin(this WebApplication app)
    {
        var login = app.Services.GetRequiredService<HouseholdLogin>();
        app.UseRateLimiter();
        app.Use(async (context, next) =>
        {
            if (!context.Request.Path.StartsWithSegments("/api")) { await next(); return; }

            bool allowed;
            var members = context.RequestServices.GetRequiredService<HouseholdMembers>();
            if (await members.ExistsAsync(context.RequestAborted))
            {
                var token = HouseholdLogin.ReadToken(context.Request);
                var member = await members.FindAsync(token, DateTime.UtcNow, context.RequestAborted);
                context.Items[MemberKey] = member;
                if (member is { Renewed: true } && context.Request.Cookies[HouseholdLogin.CookieName] == token) context.SetSessionCookie(token!);
                allowed = member is not null || !HouseholdLogin.NeedsMember(context.Request.Method, context.Request.Path);
            }
            else allowed = !login.Required || !HouseholdLogin.NeedsSession(context.Request.Path) || login.IsSignedIn(context.Request);

            if (allowed) { await next(); return; }
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            context.Response.Headers.CacheControl = "no-store";
            await context.Response.WriteAsJsonAsync(new { message = "Sign in to Nook to continue.", signInRequired = true });
        });
    }

    public static void SetSessionCookie(this HttpContext context, string token) =>
        context.Response.Cookies.Append(HouseholdLogin.CookieName, token, CookieFor(context, HouseholdLogin.Lifetime));

    public static void ClearSessionCookie(this HttpContext context) =>
        context.Response.Cookies.Delete(HouseholdLogin.CookieName, CookieFor(context, null));

    private static CookieOptions CookieFor(HttpContext context, TimeSpan? maxAge) => new()
    {
        HttpOnly = true, IsEssential = true, SameSite = SameSiteMode.Lax, Path = "/", MaxAge = maxAge,
        Secure = context.Request.IsHttps ||
            context.Request.Headers["X-Forwarded-Proto"].ToString().Equals("https", StringComparison.OrdinalIgnoreCase)
    };
}
