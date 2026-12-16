using System.Text.Json;
using System.Text.RegularExpressions;

namespace Nook.Api.Services;

public sealed record SmartSyncBox(string EntityId, string Name, bool Approved, bool SourceAvailable,
    string? Source, string[] Sources, string? PowerEntityId, string? PowerState, bool PowerAvailable)
{
    public HdmiInputPreference[] InputPreferences { get; init; } = [];
    public bool InputPreferencesUnavailable { get; init; }
}
public sealed record SyncBoxCommand(string Action, string? Value = null);

public sealed partial class HomeAssistantClient
{
    private sealed record SyncBoxBinding(string SourceId, string? PowerId);
    public static bool IsSyncBoxPowerId(string id) =>
        Regex.IsMatch(id, @"\A(light|switch)\.[a-z0-9_]+\z", RegexOptions.CultureInvariant);

    // Explicit server-side association is required: a caller cannot choose an
    // arbitrary switch/light or select entity as the target of a command.
    private SyncBoxBinding[] SyncBoxBindings =>
        (config["HomeAssistant:SyncBoxes"] ?? "")
            .Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(entry => entry.Split('|', StringSplitOptions.TrimEntries))
            .Where(p => p.Length is 1 or 2 && IsAirflowSelectId(p[0]) &&
                (p.Length == 1 || string.IsNullOrEmpty(p[1]) || IsSyncBoxPowerId(p[1])))
            .Select(p => new SyncBoxBinding(p[0], p.Length == 2 && p[1].Length > 0 ? p[1] : null))
            .GroupBy(p => p.SourceId, StringComparer.Ordinal).Select(g => g.First()).ToArray();

    private static string? SyncBoxName(HaState state) =>
        state.Attributes.ValueKind == JsonValueKind.Object &&
        state.Attributes.TryGetProperty("friendly_name", out var name) && name.ValueKind == JsonValueKind.String
            ? name.GetString() : null;

    private static SmartSyncBox MapSyncBox(SyncBoxBinding binding, HaState? source, HaState? power, bool approved)
    {
        var options = source is not null && source.Attributes.ValueKind == JsonValueKind.Object &&
            source.Attributes.TryGetProperty("options", out var value) && value.ValueKind == JsonValueKind.Array
            ? value.EnumerateArray().Where(x => x.ValueKind == JsonValueKind.String).Select(x => x.GetString()!).ToArray() : [];
        var sourceAvailable = source is not null && source.State != "unavailable" && options.Length > 0;
        var powerAvailable = power is not null && power.State is "on" or "off";
        var name = power is not null ? SyncBoxName(power) : null;
        name ??= source is not null ? SyncBoxName(source) : null;
        name = name?.Replace(" HDMI source", "", StringComparison.OrdinalIgnoreCase);
        return new(binding.SourceId, name ?? "Govee Sync Box", approved, sourceAvailable,
            sourceAvailable && options.Contains(source!.State, StringComparer.Ordinal) ? source.State : null,
            options, binding.PowerId, powerAvailable ? power!.State : null, powerAvailable);
    }

    private SmartSyncBox[] DiscoverSyncBoxes(HaState[] states)
    {
        var bindings = SyncBoxBindings;
        var result = bindings.Select(b => MapSyncBox(b,
            states.FirstOrDefault(s => s.EntityId == b.SourceId),
            states.FirstOrDefault(s => s.EntityId == b.PowerId), true)).ToList();
        // Read-only discovery helps the user locate the exact HDMI entity ID.
        // Never infer or approve its companion power entity.
        foreach (var state in states.Where(s => IsAirflowSelectId(s.EntityId) &&
            (s.EntityId.EndsWith("_hdmi_source", StringComparison.Ordinal) ||
             SyncBoxName(s)?.EndsWith(" HDMI source", StringComparison.OrdinalIgnoreCase) == true)))
        {
            if (bindings.Any(b => b.SourceId == state.EntityId)) continue;
            result.Add(MapSyncBox(new(state.EntityId, null), state, null, false));
        }
        return result.OrderByDescending(s => s.Approved).ThenBy(s => s.Name).ToArray();
    }

    public static (string Domain, string Service, Dictionary<string, object> Data) BuildSyncBoxCommand(SmartSyncBox box, SyncBoxCommand command)
    {
        if (!box.Approved || !IsAirflowSelectId(box.EntityId))
            throw new SmartHomeException(403, "This Sync Box has not been configured in Nook.");
        if (command.Action == "source")
        {
            if (!box.SourceAvailable || command.Value is null || !box.Sources.Contains(command.Value, StringComparer.Ordinal))
                throw new SmartHomeException(400, "The HDMI source is unavailable or not supported.");
            return ("select", "select_option", new() { ["entity_id"] = box.EntityId, ["option"] = command.Value });
        }
        if (command.Action is "turn_on" or "turn_off")
        {
            if (box.PowerEntityId is null || !IsSyncBoxPowerId(box.PowerEntityId) || !box.PowerAvailable)
                throw new SmartHomeException(409, "The Sync Box power entity is missing or unavailable.");
            return (box.PowerEntityId.Split('.')[0], command.Action, new() { ["entity_id"] = box.PowerEntityId });
        }
        throw new SmartHomeException(400, "The requested Sync Box command is not supported.");
    }

    public async Task ControlSyncBox(string entityId, SyncBoxCommand command, CancellationToken ct)
    {
        var binding = SyncBoxBindings.FirstOrDefault(b => b.SourceId == entityId);
        if (binding is null) throw new SmartHomeException(403, "This Sync Box has not been configured in Nook.");
        // Read actual capabilities; do not make a cloud call for unsupported options.
        var states = await Request<HaState[]>(HttpMethod.Get, "/api/states", null, ct);
        var box = MapSyncBox(binding, states.FirstOrDefault(s => s.EntityId == binding.SourceId),
            states.FirstOrDefault(s => s.EntityId == binding.PowerId), true);
        var (domain, service, data) = BuildSyncBoxCommand(box, command);
        // Govee may report state optimistically or on a later poll. A service
        // response is acceptance only; do not repeat or claim hardware confirmation.
        await Request<JsonElement>(HttpMethod.Post, "/api/services/" + domain + "/" + service, data, ct);
    }
}
