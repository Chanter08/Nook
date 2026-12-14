using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;

namespace Nook.Api.Services;

public sealed record SmartClimate(
    string EntityId, string Name, string State, bool Approved, bool Available,
    decimal? CurrentTemperature, decimal? TargetTemperature, decimal? MinTemperature,
    decimal? MaxTemperature, decimal? TemperatureStep, string? TemperatureUnit,
    string[] HvacModes, string? FanMode, string[] FanModes, string? HvacAction,
    bool SupportsTemperature)
{
    public string? SwingMode { get; init; }
    public string[] SwingModes { get; init; } = [];
    public string? SwingHorizontalMode { get; init; }
    public string[] SwingHorizontalModes { get; init; } = [];
}
public sealed record SmartHomeSnapshot(bool Configured, SmartClimate[] Devices);
public sealed record ClimateCommand(string Action, string? Mode, decimal? Temperature);
public sealed class SmartHomeException(int status, string message) : Exception(message)
{
    public int Status { get; } = status;
}

public sealed class HomeAssistantClient(HttpClient http, IConfiguration config)
{
    private string? Token => config["HomeAssistant:AccessToken"];
    private string? BaseUrl => config["HomeAssistant:BaseUrl"];
    private HashSet<string> Approved => (config["HomeAssistant:AllowedEntities"] ?? "")
        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
        .ToHashSet(StringComparer.Ordinal);
    public bool Configured => !string.IsNullOrWhiteSpace(Token) &&
        Uri.TryCreate(BaseUrl, UriKind.Absolute, out var uri) &&
        (uri.Scheme is "http" or "https") && string.IsNullOrEmpty(uri.UserInfo) &&
        uri.AbsolutePath == "/" && string.IsNullOrEmpty(uri.Query) && string.IsNullOrEmpty(uri.Fragment);

    public static bool IsClimateId(string id) =>
        Regex.IsMatch(id, @"\Aclimate\.[a-z0-9_]+\z", RegexOptions.CultureInvariant);

    private async Task<T> Request<T>(HttpMethod method, string path, object? body, CancellationToken ct)
    {
        if (!Configured) throw new SmartHomeException(503, "Home Assistant is not configured.");
        using var request = new HttpRequestMessage(method, new Uri(new Uri(BaseUrl!), path));
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", Token);
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        if (body is not null) request.Content = JsonContent.Create(body);
        try
        {
            using var response = await http.SendAsync(request, ct);
            if (response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden)
                throw new SmartHomeException(502, "Home Assistant rejected the configured access token or permissions.");
            if (!response.IsSuccessStatusCode)
                throw new SmartHomeException(502, "Home Assistant rejected the request. Check the device in Home Assistant.");
            return await response.Content.ReadFromJsonAsync<T>(cancellationToken: ct)
                ?? throw new SmartHomeException(502, "Home Assistant returned an empty response.");
        }
        catch (HttpRequestException) { throw new SmartHomeException(502, "Could not reach Home Assistant. Check its address and network."); }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        { throw new SmartHomeException(504, "Home Assistant did not respond in time. Refresh the device before retrying."); }
        catch (JsonException) { throw new SmartHomeException(502, "Home Assistant returned an unexpected response."); }
    }

    public async Task<SmartHomeSnapshot> Discover(CancellationToken ct)
    {
        if (!Configured) return new(false, []);
        var states = await Request<HaState[]>(HttpMethod.Get, "/api/states", null, ct);
        var allowed = Approved;
        return new(true, states.Where(s => IsClimateId(s.EntityId)).Select(s => Map(s, allowed.Contains(s.EntityId)))
            .OrderByDescending(s => s.Approved).ThenBy(s => s.Name).ToArray());
    }

    public async Task<SmartClimate> Command(string entityId, ClimateCommand command, CancellationToken ct)
    {
        if (!IsClimateId(entityId) || !Approved.Contains(entityId))
            throw new SmartHomeException(403, "This device has not been approved in Nook's server configuration.");
        var state = await Request<HaState>(HttpMethod.Get, "/api/states/" + entityId, null, ct);
        var device = Map(state, true);
        if (!device.Available) throw new SmartHomeException(409, "Device is unavailable.");
        var (service, data) = BuildCommand(device, command);
        await Request<JsonElement>(HttpMethod.Post, "/api/services/climate/" + service, data, ct);
        // A successful service call may precede the integration\u2019s state update.
        // Read back without resending the command, and do not report stale state as success.
        using var confirmation = CancellationTokenSource.CreateLinkedTokenSource(ct);
        confirmation.CancelAfter(TimeSpan.FromSeconds(15));
        SmartClimate? lastReported = null;
        try
        {
            foreach (var delay in new[] { 0, 400, 800, 1500, 2500, 4000, 4000 })
            {
                if (delay > 0) await Task.Delay(delay, confirmation.Token);
                var actual = Map(await Request<HaState>(HttpMethod.Get, "/api/states/" + entityId, null, confirmation.Token), true);
                lastReported = actual;
                if (MatchesCommand(actual, command)) return actual;
                if (!actual.Available) break;
            }
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested) { }
        var requested = command.Action == "temperature" ? command.Temperature?.ToString(System.Globalization.CultureInfo.InvariantCulture) : command.Mode;
        var reported = command.Action switch
        {
            "temperature" => lastReported?.TargetTemperature?.ToString(System.Globalization.CultureInfo.InvariantCulture),
            "fan_mode" => lastReported?.FanMode,
            "swing_mode" => lastReported?.SwingMode,
            "swing_horizontal_mode" => lastReported?.SwingHorizontalMode,
            _ => lastReported?.State
        };
        throw new SmartHomeException(409, $"Home Assistant did not confirm {command.Action}: requested {requested ?? "unknown"}, reported {reported ?? "unknown"} (mode: {lastReported?.State ?? "unknown"}). Check this setting directly in Home Assistant.");
    }

    public static bool MatchesCommand(SmartClimate device, ClimateCommand command) => device.Available && (command.Action switch
    {
        "hvac_mode" => string.Equals(device.State, command.Mode, StringComparison.Ordinal),
        "fan_mode" => string.Equals(device.FanMode, command.Mode, StringComparison.Ordinal),
        "swing_mode" => command.Mode is not null && string.Equals(device.SwingMode, command.Mode, StringComparison.Ordinal),
        "swing_horizontal_mode" => command.Mode is not null && string.Equals(device.SwingHorizontalMode, command.Mode, StringComparison.Ordinal),
        "temperature" => device.TargetTemperature is decimal actual && command.Temperature is decimal requested && Math.Abs(actual - requested) < 0.0001m,
        _ => false
    });

    public static (string Service, Dictionary<string, object> Data) BuildCommand(SmartClimate device, ClimateCommand command)
    {
        if (!device.Approved || !device.Available || !IsClimateId(device.EntityId))
            throw new SmartHomeException(403, "Device control is not available.");
        var data = new Dictionary<string, object> { ["entity_id"] = device.EntityId };
        switch (command.Action)
        {
            case "hvac_mode" when command.Mode is not null && device.HvacModes.Contains(command.Mode, StringComparer.Ordinal):
                data["hvac_mode"] = command.Mode;
                return ("set_hvac_mode", data);
            case "fan_mode" when device.State != "off" && command.Mode is not null && device.FanModes.Contains(command.Mode, StringComparer.Ordinal):
                data["fan_mode"] = command.Mode;
                return ("set_fan_mode", data);
            case "swing_mode" when device.State != "off" && command.Mode is not null && device.SwingModes.Contains(command.Mode, StringComparer.Ordinal):
                data["swing_mode"] = command.Mode;
                return ("set_swing_mode", data);
            case "swing_horizontal_mode" when device.State != "off" && command.Mode is not null && device.SwingHorizontalModes.Contains(command.Mode, StringComparer.Ordinal):
                data["swing_horizontal_mode"] = command.Mode;
                return ("set_swing_horizontal_mode", data);
            case "temperature" when device.State is not ("off" or "fan_only" or "heat_cool") &&
                device.SupportsTemperature && command.Temperature is decimal value &&
                device.MinTemperature is decimal min && device.MaxTemperature is decimal max &&
                value >= min && value <= max &&
                (device.TemperatureStep is not decimal step || step <= 0 ||
                    Math.Abs((value - min) / step - Math.Round((value - min) / step)) < 0.0001m):
                data["temperature"] = value;
                return ("set_temperature", data);
            default: throw new SmartHomeException(400, "The requested setting is not supported by this device.");
        }
    }

    private static SmartClimate Map(HaState state, bool approved)
    {
        var a = state.Attributes;
        string? Str(string name) => a.ValueKind == JsonValueKind.Object && a.TryGetProperty(name, out var v) &&
            v.ValueKind == JsonValueKind.String ? v.GetString() : null;
        decimal? Num(string name) => a.ValueKind == JsonValueKind.Object && a.TryGetProperty(name, out var v) &&
            v.ValueKind == JsonValueKind.Number && v.TryGetDecimal(out var n) ? n : null;
        string[] List(string name) => a.ValueKind == JsonValueKind.Object && a.TryGetProperty(name, out var v) &&
            v.ValueKind == JsonValueKind.Array ? v.EnumerateArray().Where(x => x.ValueKind == JsonValueKind.String)
                .Select(x => x.GetString()!).ToArray() : [];
        var features = Num("supported_features");
        return new(state.EntityId, Str("friendly_name") ?? state.EntityId, state.State, approved,
            state.State is not ("unavailable" or "unknown"),
            Num("current_temperature"), Num("temperature"), Num("min_temp"), Num("max_temp"),
            Num("target_temp_step"), Str("temperature_unit"), List("hvac_modes"),
            Str("fan_mode"), List("fan_modes"), Str("hvac_action"),
            features is decimal flags && ((int)flags & 1) != 0 && Num("temperature") is not null)
        {
            SwingMode = Str("swing_mode"),
            SwingModes = List("swing_modes"),
            SwingHorizontalMode = Str("swing_horizontal_mode"),
            SwingHorizontalModes = List("swing_horizontal_modes")
        };
    }

    private sealed record HaState(
        [property: JsonPropertyName("entity_id")] string EntityId,
        [property: JsonPropertyName("state")] string State,
        [property: JsonPropertyName("attributes")] JsonElement Attributes);
}
