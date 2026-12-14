using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace Nook.Api.Services;

public sealed record HdmiInputPreference(string Source, string? Label, string? Icon);

public sealed class HdmiInputPreferences(IConfiguration config, IWebHostEnvironment environment)
{
    private static readonly HashSet<string> Icons = new(StringComparer.Ordinal)
    { "cable", "gamepad", "tv", "streaming", "computer", "disc", "audio", "satellite", "apple", "film", "box", "nintendo-switch" };
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private string Root => config["SmartHome:PreferencesPath"] ?? Path.Combine(environment.ContentRootPath, "data", "smart-home");
    private string FilePath(string entityId) =>
        Path.Combine(Root, Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(entityId))) + ".json");

    public static HdmiInputPreference[] Validate(string[] sources, HdmiInputPreference[]? input)
    {
        if (input is null || input.Length > 32)
            throw new SmartHomeException(400, "Invalid HDMI input preferences.");
        var seen = new HashSet<string>(StringComparer.Ordinal);
        var result = new List<HdmiInputPreference>();
        foreach (var item in input)
        {
            if (item is null || string.IsNullOrEmpty(item.Source) || !sources.Contains(item.Source, StringComparer.Ordinal) || !seen.Add(item.Source))
                throw new SmartHomeException(400, "HDMI input must match a unique source reported by Home Assistant.");
            var label = item.Label?.Trim() ?? "";
            var icon = item.Icon ?? "cable";
            if (label.Length > 40 || label.Any(char.IsControl) || !Icons.Contains(icon))
                throw new SmartHomeException(400, "Choose a supported icon and a name of up to 40 characters.");
            if (label.Length > 0 || icon != "cable") result.Add(new(item.Source, label, icon));
        }
        return result.ToArray();
    }

    public async Task<HdmiInputPreference[]> Read(string entityId, CancellationToken ct)
    {
        try
        {
            var json = await File.ReadAllTextAsync(FilePath(entityId), ct);
            return JsonSerializer.Deserialize<HdmiInputPreference[]>(json, JsonOptions) ?? [];
        }
        catch (FileNotFoundException) { return []; }
        catch (DirectoryNotFoundException) { return []; }
    }

    public async Task Save(string entityId, HdmiInputPreference[] preferences, CancellationToken ct)
    {
        Directory.CreateDirectory(Root);
        var target = FilePath(entityId);
        var temporary = target + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            await File.WriteAllTextAsync(temporary, JsonSerializer.Serialize(preferences, JsonOptions), ct);
            File.Move(temporary, target, overwrite: true);
        }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
    }
}
