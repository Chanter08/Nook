using Nook.Api.Services;

namespace Nook.Api.Endpoints;

public static class SmartHomeEndpoints
{
    public static void MapSmartHomeEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/smart-home");
        group.MapGet("/devices", async (HomeAssistantClient client, HttpContext context, CancellationToken ct) =>
        {
            context.Response.Headers.CacheControl = "no-store";
            try { return Results.Ok(await client.Discover(ct)); }
            catch (SmartHomeException ex) { return Results.Json(new { message = ex.Message }, statusCode: ex.Status); }
        });
        group.MapPost("/sync-boxes/{entityId}/command", async (string entityId, SyncBoxCommand command,
            HomeAssistantClient client, HttpContext context, CancellationToken ct) =>
        {
            context.Response.Headers.CacheControl = "no-store";
            if (context.Request.Headers["X-Nook-Smart-Home"].ToString() != "1")
                return Results.BadRequest(new { message = "Missing smart home command header." });
            try { await client.ControlSyncBox(entityId, command, ct); return Results.NoContent(); }
            catch (SmartHomeException ex) { return Results.Json(new { message = ex.Message }, statusCode: ex.Status); }
        });
        group.MapPost("/televisions/{entityId}/command", async (string entityId, TelevisionCommand command,
            HomeAssistantClient client, HttpContext context, CancellationToken ct) =>
        {
            context.Response.Headers.CacheControl = "no-store";
            if (context.Request.Headers["X-Nook-Smart-Home"].ToString() != "1")
                return Results.BadRequest(new { message = "Missing smart home command header." });
            try { await client.TelevisionRemote(entityId, command, ct); return Results.NoContent(); }
            catch (SmartHomeException ex) { return Results.Json(new { message = ex.Message }, statusCode: ex.Status); }
        });
        group.MapPost("/devices/{entityId}/command", async (string entityId, ClimateCommand command,
            HomeAssistantClient client, HttpContext context, CancellationToken ct) =>
        {
            context.Response.Headers.CacheControl = "no-store";
            // A non-simple header prevents cross-site form submission; Nook's existing
            // private LAN/Tailscale boundary remains required (not an authentication layer).
            if (context.Request.Headers["X-Nook-Smart-Home"].ToString() != "1")
                return Results.BadRequest(new { message = "Missing smart home command header." });
            try { return Results.Ok(await client.Command(entityId, command, ct)); }
            catch (SmartHomeException ex) { return Results.Json(new { message = ex.Message }, statusCode: ex.Status); }
        });
    }
}
