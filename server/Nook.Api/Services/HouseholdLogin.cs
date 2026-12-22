using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.RateLimiting;

namespace Nook.Api.Services;

/// <summary>
/// One optional shared password for the household (Auth:Password, NOOK_PASSWORD in .env).
/// Without it Nook behaves as before and relies on the private network alone.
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

    public bool IsSignedIn(HttpRequest request)
    {
        var header = request.Headers.Authorization.ToString();
        var token = header.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase)
            ? header["Bearer ".Length..].Trim()
            : request.Cookies[CookieName];
        return IsValid(token, DateTimeOffset.UtcNow);
    }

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

    private string Sign(string value) =>
        Convert.ToHexString(HMACSHA256.HashData(_key!, Encoding.UTF8.GetBytes(value)));

    private static byte[] Derive(string password) => Rfc2898DeriveBytes.Pbkdf2(
        password, "nook-household-login-v1"u8, 100_000, HashAlgorithmName.SHA256, 32);
}

public static class HouseholdLoginExtensions
{
    private const string LoginLimit = "household-login";

    public static IServiceCollection AddHouseholdLogin(this IServiceCollection services)
    {
        services.AddSingleton<HouseholdLogin>();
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

    public static void UseHouseholdLogin(this WebApplication app)
    {
        var login = app.Services.GetRequiredService<HouseholdLogin>();
        if (!login.Required)
            app.Logger.LogWarning("No household password is set (NOOK_PASSWORD). Anyone who can reach this server can use Nook.");

        app.UseRateLimiter();
        app.Use(async (context, next) =>
        {
            if (login.Required && HouseholdLogin.NeedsSession(context.Request.Path) && !login.IsSignedIn(context.Request))
            {
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                context.Response.Headers.CacheControl = "no-store";
                await context.Response.WriteAsJsonAsync(new { message = "Sign in to Nook to continue.", signInRequired = true });
                return;
            }
            await next();
        });
    }

    public sealed record LoginRequest(string? Password, bool WantToken = false);

    public static void MapHouseholdLogin(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/auth");
        group.MapGet("/status", (HouseholdLogin login, HttpContext context) =>
        {
            context.Response.Headers.CacheControl = "no-store";
            return Results.Ok(new { required = login.Required, signedIn = !login.Required || login.IsSignedIn(context.Request) });
        });
        group.MapPost("/login", (LoginRequest request, HouseholdLogin login, HttpContext context) =>
        {
            if (!login.Required) return Results.Ok(new { token = (string?)null });
            if (!login.PasswordMatches(request.Password))
                return Results.Json(new { message = "That password isn't right." }, statusCode: StatusCodes.Status401Unauthorized);
            var token = login.Issue(DateTimeOffset.UtcNow);
            context.Response.Cookies.Append(HouseholdLogin.CookieName, token, CookieFor(context, HouseholdLogin.Lifetime));
            // Packaged apps run on another origin where the cookie is not sent.
            return Results.Ok(new { token = request.WantToken ? token : null });
        }).RequireRateLimiting(LoginLimit);
        group.MapPost("/logout", (HttpContext context) =>
        {
            context.Response.Cookies.Delete(HouseholdLogin.CookieName, CookieFor(context, null));
            return Results.NoContent();
        });
    }

    private static CookieOptions CookieFor(HttpContext context, TimeSpan? maxAge) => new()
    {
        HttpOnly = true, IsEssential = true, SameSite = SameSiteMode.Lax, Path = "/", MaxAge = maxAge,
        Secure = context.Request.IsHttps ||
            context.Request.Headers["X-Forwarded-Proto"].ToString().Equals("https", StringComparison.OrdinalIgnoreCase)
    };
}
