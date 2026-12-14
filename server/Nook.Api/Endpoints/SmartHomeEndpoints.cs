using Nook.Api.Services;

namespace Nook.Api.Endpoints;

public static class SmartHomeEndpoints
{
    public static void MapSmartHomeEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/smart-home");
        group.MapGet("/devices", async (HomeAssistantClient client, HdmiInputPreferences preferences, HttpContext context, CancellationToken ct) =>
        {
            context.Response.Headers.CacheControl = "no-store";
            try
            {
                var snapshot = await client.Discover(ct);
                var boxes = new List<SmartSyncBox>();
                foreach (var box in snapshot.SyncBoxes)
                {
                    if (!box.Approved) { boxes.Add(box); continue; }
                    try { boxes.Add(box with { InputPreferences = await preferences.Read(box.EntityId, ct) }); }
                    catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or System.Text.Json.JsonException)
                    { boxes.Add(box with { InputPreferencesUnavailable = true }); }
                }
                return Results.Ok(snapshot with { SyncBoxes = boxes.ToArray() });
            }
            catch (SmartHomeException ex) { return Results.Json(new { message = ex.Message }, statusCode: ex.Status); }
        });
        group.MapPut("/sync-boxes/{entityId}/inputs", async (string entityId, HdmiInputPreference[] input,
            HomeAssistantClient client, HdmiInputPreferences preferences, HttpContext context, CancellationToken ct) =>
        {
            context.Response.Headers.CacheControl = "no-store";
            if (context.Request.Headers["X-Nook-Smart-Home"].ToString() != "1")
                return Results.BadRequest(new { message = "Missing smart home command header." });
            try
            {
                var snapshot = await client.Discover(ct);
                var box = snapshot.SyncBoxes.FirstOrDefault(b => b.EntityId == entityId && b.Approved);
                if (box is null) return Results.StatusCode(403);
                if (box.Sources.Length == 0) return Results.BadRequest(new { message = "Home Assistant is not reporting HDMI sources." });
                var validated = HdmiInputPreferences.Validate(box.Sources, input);
                // Preserve preferences for temporarily absent sources.
                var previous = await preferences.Read(entityId, ct);
                var combined = previous.Where(p => !box.Sources.Contains(p.Source, StringComparer.Ordinal))
                    .Concat(validated).ToArray();
                await preferences.Save(entityId, combined, ct);
                return Results.Ok(combined);
            }
            catch (SmartHomeException ex) { return Results.Json(new { message = ex.Message }, statusCode: ex.Status); }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or System.Text.Json.JsonException)
            { return Results.Json(new { message = "Could not read or save HDMI preferences on the server." }, statusCode: 503); }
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
        group.MapPost("/devices/{entityId}/reload", async (string entityId,
            HomeAssistantClient client, HttpContext context, CancellationToken ct) =>
        {
            context.Response.Headers.CacheControl = "no-store";
            if (context.Request.Headers["X-Nook-Smart-Home"].ToString() != "1")
                return Results.BadRequest(new { message = "Missing smart home command header." });
            try { await client.ReloadClimateIntegration(entityId, ct); return Results.NoContent(); }
            catch (SmartHomeException ex) { return Results.Json(new { message = ex.Message }, statusCode = ex.Status); }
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
