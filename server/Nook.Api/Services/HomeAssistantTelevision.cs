using System.Text.Json;
using System.Text.RegularExpressions;

namespace Nook.Api.Services;

public sealed record SmartTelevision(string EntityId, string Name, string State, bool Approved, bool Available,
    string? Source, string[] Sources, decimal? Volume, bool? Muted, bool SupportsVolume, bool SupportsSources)
{
    public SmartAndroidRemote? AndroidRemote { get; init; }
}
public sealed record SmartAndroidRemote(string EntityId, string State, bool Available);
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

    // The configuration binds one specific Android TV remote to an approved LG TV.
    private (string Remote, string? MediaPlayer)? AndroidBinding(string televisionId)
    {
        foreach (var entry in (config["HomeAssistant:AndroidTvRemotes"] ?? "").Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var parts = entry.Split('|', StringSplitOptions.TrimEntries);
            if (parts.Length is 2 or 3 && parts[0] == televisionId && IsAndroidRemoteId(parts[1]) &&
                (parts.Length == 2 || (IsTelevisionId(parts[2]) && parts[2] != televisionId)))
                return (parts[1], parts.Length == 3 ? parts[2] : null);
        }
        return null;
    }

    public static bool IsAndroidRemoteId(string id) =>
        Regex.IsMatch(id, @"\Aremote\.[a-z0-9_]+\z", RegexOptions.CultureInvariant);

    private SmartTelevision AttachAndroidRemote(SmartTelevision tv, HaState[] states)
    {
        if (!tv.Approved || AndroidBinding(tv.EntityId) is not { } binding) return tv;
        var state = states.FirstOrDefault(s => s.EntityId == binding.Remote);
        return tv with { AndroidRemote = new(binding.Remote, state?.State ?? "unavailable",
            state is not null && state.State is not ("unknown" or "unavailable")) };
    }

    private static readonly Dictionary<string, string> AndroidButtons = new(StringComparer.Ordinal)
    {
        ["UP"] = "DPAD_UP", ["DOWN"] = "DPAD_DOWN", ["LEFT"] = "DPAD_LEFT", ["RIGHT"] = "DPAD_RIGHT",
        ["ENTER"] = "DPAD_CENTER", ["HOME"] = "HOME", ["BACK"] = "BACK", ["MENU"] = "SETTINGS",
        ["PLAY"] = "MEDIA_PLAY", ["PAUSE"] = "MEDIA_PAUSE", ["POWER"] = "POWER"
    };

    public static (string Domain, string Service, Dictionary<string, object> Data) BuildAndroidCommand(
        SmartTelevision tv, TelevisionCommand command)
    {
        if (!tv.Approved || !IsTelevisionId(tv.EntityId) || tv.AndroidRemote is not { } remote || !IsAndroidRemoteId(remote.EntityId))
            throw new SmartHomeException(403, "No approved Android TV remote is linked to this television.");
        if (!remote.Available || (remote.State == "off" && command.Value != "POWER"))
            throw new SmartHomeException(409, "The Android TV remote is off or unavailable.");
        if (command.Action != "android_button" || command.Value is null || !AndroidButtons.TryGetValue(command.Value, out var key))
            throw new SmartHomeException(400, "The requested Android TV command is not supported.");
        return ("remote", "send_command", new() { ["entity_id"] = remote.EntityId, ["command"] = key });
    }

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
        var tv = MapTelevision(state, true);
        if (command.Action == "android_button")
        {
            if (AndroidBinding(entityId) is not { } binding)
                throw new SmartHomeException(403, "No Android TV remote is configured for this television.");
            var remote = await Request<HaState>(HttpMethod.Get, "/api/states/" + binding.Remote, null, ct);
            if (remote.EntityId != binding.Remote) throw new SmartHomeException(400, "Unexpected remote entity.");
            tv = AttachAndroidRemote(tv, [remote]);
        }
        var (domain, service, data) = command.Action == "android_button"
            ? BuildAndroidCommand(tv, command) : BuildTelevisionCommand(tv, command);
        // Button presses do not necessarily change HA state. Report acceptance,
        // never replay a press or pretend it has been physically confirmed.
        await Request<JsonElement>(HttpMethod.Post, "/api/services/" + domain + "/" + service, data, ct);
    }
}
