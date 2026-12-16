using System.Collections.Concurrent;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Nook.Api.Services;

public sealed partial class HomeAssistantClient
{
    private static readonly ConcurrentDictionary<string, DateTimeOffset> ReloadCooldowns = new(StringComparer.Ordinal);

    public static string BuildReloadLookup(string entityId, bool approved)
    {
        if (!approved || !IsClimateId(entityId))
            throw new SmartHomeException(403, "Only approved AC entities can reload their integration.");
        // Entity IDs are restricted to lowercase letters, digits and underscores.
        // Never accept user-supplied templates or arbitrary config entry IDs.
        return "{{ config_entry_id('" + entityId + "') or '' }}";
    }

    public static Dictionary<string, object> BuildReloadRequest(string entryId)
    {
        var id = entryId.Trim();
        if (!Regex.IsMatch(id, @"\A[A-Za-z0-9_-]{16,64}\z", RegexOptions.CultureInvariant))
            throw new SmartHomeException(409, "Home Assistant could not locate the AC integration's configuration entry.");
        return new() { ["entry_id"] = id };
    }

    public async Task ReloadClimateIntegration(string entityId, CancellationToken ct)
    {
        var template = BuildReloadLookup(entityId, Approved.Contains(entityId));
        var entryId = (await Request<string>(HttpMethod.Post, "/api/template", new { template }, ct)).Trim();
        var data = BuildReloadRequest(entryId);
        // Gate by entry, not by entity: two AC entities can share an integration.
        var now = DateTimeOffset.UtcNow;
        var until = now.AddSeconds(60);
        while (true)
        {
            if (ReloadCooldowns.TryGetValue(entryId, out var previous))
            {
                if (previous > now)
                    throw new SmartHomeException(429, "A reload was recently requested. Allow up to a minute for the AC to reconnect.");
                if (ReloadCooldowns.TryUpdate(entryId, until, previous)) break;
            }
            else if (ReloadCooldowns.TryAdd(entryId, until)) break;
        }
        try
        {
            await Request<JsonElement>(HttpMethod.Post, "/api/services/homeassistant/reload_config_entry", data, ct, TimeSpan.FromSeconds(45));
        }
        catch (SmartHomeException ex) when (ex.Status == 504)
        {
            throw new SmartHomeException(504, "The reload response timed out. Home Assistant may still be reconnecting; check the device state before trying again.");
        }
        // Keep the cooldown even on timeout or a rejected response: do not
        // automatically retry a potentially accepted reload.
    }
}
