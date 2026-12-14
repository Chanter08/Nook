using System.Text.Json;
using System.Text.RegularExpressions;

namespace Nook.Api.Services;

public sealed record SmartTelevision(string EntityId, string Name, string State, bool Approved, bool Available,
    string? Source, string[] Sources, decimal? Volume, bool? Muted, bool SupportsVolume, bool SupportsSources);
public sealed record TelevisionCommand(string Action, string? Value = null, decimal? Volume = null);

public sealed partial class HomeAssistantClient
{
    // Only documented remote buttons are permitted; no generic webOS command endpoint.
    private static readonly HashSet<string> RemoteButtons = new(StringComparer.Ordinal)
    {
        "UP", "DOWN", "LEFT", "RIGHT", "ENTER", "HOME", "BACK", "MENU", "EXIT", "INFO", "GUIDE",
        "MUTE", "VOLUMEUP", "VOLUMEDOWN", "CHANNELUP", "CHANNELDOWN", "PLAY", "PAUSE",
        "RED", "GREEN", "YELLOW", "BLUE", "NETFLIX", "AMAZON", "CC", "DASH", "ASTERISK",
        "0", "1", "2", "3", "4", "5", "6", "7", "8", "9"
    };

    public static bool IsTelevisionId(string id) =>
        Regex.IsMatch(id, @"\Amedia_player\.[a-z0-9_]+\z", RegexOptions.CultureInvariant);

    private static bool IsTelevision(HaState state) => state.Attributes.ValueKind == JsonValueKind.Object &&
        state.Attributes.TryGetProperty("device_class", out var value) && value.ValueKind == JsonValueKind.String &&
        value.GetString() == "tv";

    private static SmartTelevision MapTelevision(HaState state, bool approved)
    {
        var a = state.Attributes;
        string? Str(string name) => a.ValueKind == JsonValueKind.Object && a.TryGetProperty(name, out var v) &&
            v.ValueKind == JsonValueKind.String ? v.GetString() : null;
        decimal? Num(string name) => a.ValueKind == JsonValueKind.Object && a.TryGetProperty(name, out var v) &&
            v.ValueKind == JsonValueKind.Number && v.TryGetDecimal(out var n) ? n : null;
        bool? Bool(string name) => a.ValueKind == JsonValueKind.Object && a.TryGetProperty(name, out var v) &&
            v.ValueKind is JsonValueKind.True or JsonValueKind.False ? v.GetBoolean() : null;
        string[] List(string name) => a.ValueKind == JsonValueKind.Object && a.TryGetProperty(name, out var v) &&
            v.ValueKind == JsonValueKind.Array ? v.EnumerateArray().Where(x => x.ValueKind == JsonValueKind.String)
                .Select(x => x.GetString()!).ToArray() : [];
        var flags = (int)(Num("supported_features") ?? 0);
        return new(state.EntityId, Str("friendly_name") ?? state.EntityId, state.State, approved,
            state.State is not ("unknown" or "unavailable"), Str("source"), List("source_list"),
            Num("volume_level"), Bool("is_volume_muted"), (flags & 4) != 0, (flags & 2048) != 0);
    }

    public static (string Domain, string Service, Dictionary<string, object> Data) BuildTelevisionCommand(SmartTelevision tv, TelevisionCommand command)
    {
        if (!tv.Approved || !IsTelevisionId(tv.EntityId))
            throw new SmartHomeException(403, "This television has not been approved in Nook's server configuration.");
        var data = new Dictionary<string, object> { ["entity_id"] = tv.EntityId };
        // webOS may report unavailable while powered off. Home Assistant's
        // turn_on trigger can invoke an explicitly configured Wake-on-LAN automation.
        if (command.Action == "turn_on") return ("media_player", "turn_on", data);
        if (!tv.Available || tv.State is "off" or "standby")
            throw new SmartHomeException(409, "The television is off or unavailable. Turn it on first.");
        switch (command.Action)
        {
            case "turn_off": return ("media_player", "turn_off", data);
            case "button" when command.Value is not null && RemoteButtons.Contains(command.Value):
                data["button"] = command.Value;
                return ("webostv", "button", data);
            case "source" when tv.SupportsSources && command.Value is not null && tv.Sources.Contains(command.Value, StringComparer.Ordinal):
                data["source"] = command.Value;
                return ("media_player", "select_source", data);
            case "volume" when tv.SupportsVolume && command.Volume is decimal volume && volume >= 0 && volume <= 1:
                data["volume_level"] = volume;
                return ("media_player", "volume_set", data);
            default: throw new SmartHomeException(400, "The requested remote command is not supported.");
        }
    }

    public async Task TelevisionRemote(string entityId, TelevisionCommand command, CancellationToken ct)
    {
        if (!IsTelevisionId(entityId) || !Approved.Contains(entityId))
            throw new SmartHomeException(403, "This television has not been approved in Nook's server configuration.");
        var state = await Request<HaState>(HttpMethod.Get, "/api/states/" + entityId, null, ct);
        if (state.EntityId != entityId) throw new SmartHomeException(400, "Unexpected television entity.");
        var (domain, service, data) = BuildTelevisionCommand(MapTelevision(state, true), command);
        // Button presses do not necessarily change HA state. Report acceptance,
        // never replay a press or pretend it has been physically confirmed.
        await Request<JsonElement>(HttpMethod.Post, "/api/services/" + domain + "/" + service, data, ct);
    }
}
