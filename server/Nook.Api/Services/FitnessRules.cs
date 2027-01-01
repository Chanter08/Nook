using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Nook.Api.Services;

/// <summary>
/// The only fields a fitness document may hold, and their limits. A change is a set of
/// "path: value" pairs, where null clears the field. Sending single fields instead of whole
/// days lets a phone that was offline add a workout without undoing what another device saved.
/// </summary>
public static partial class FitnessRules
{
    public const int MaxChanges = 200;
    public const int MaxLength = 32_000;
    public static readonly string[] Sessions = ["A", "B", "C", "run", "bike", "rest"];

    [GeneratedRegex("^[A-Za-z0-9_-]{1,40}$")]
    private static partial Regex Id();

    public static bool ValidDate(DateOnly date, DateOnly todayUtc) =>
        date >= new DateOnly(2000, 1, 1) && date.DayNumber - todayUtc.DayNumber <= 1;

    /// <summary>Applies the changes to the document, or returns null when one is not allowed.</summary>
    public static string? Apply(string data, IReadOnlyDictionary<string, JsonElement> changes, bool profile)
    {
        if (changes.Count is 0 or > MaxChanges) return null;
        var root = JsonNode.Parse(data)!.AsObject();
        foreach (var (path, value) in changes)
        {
            var keys = path.Split('.');
            if (!(profile ? ProfileField(keys, value) : DayField(keys, value))) return null;
            Set(root, keys, value);
        }
        var result = root.ToJsonString();
        return result.Length <= MaxLength ? result : null;
    }

    private static void Set(JsonObject root, string[] keys, JsonElement value)
    {
        var clear = value.ValueKind == JsonValueKind.Null;
        var target = root;
        foreach (var key in keys[..^1])
        {
            if (target[key] is not JsonObject next)
            {
                if (clear) return;
                target[key] = next = new JsonObject();
            }
            target = next;
        }
        if (clear) target.Remove(keys[^1]);
        else target[keys[^1]] = JsonNode.Parse(value.GetRawText());
    }

    private static bool DayField(string[] keys, JsonElement v)
    {
        var clear = v.ValueKind == JsonValueKind.Null;
        return keys switch
        {
            ["w"] => clear || Number(v, 40, 300),
            ["waist"] => clear || Number(v, 50, 200),
            ["steps"] => clear || Whole(v, 0, 100_000),
            ["h", var id] => Id().IsMatch(id) && (clear || Flag(v)),
            ["s", "t"] => clear || OneOf(v, Sessions),
            ["s", "done"] => clear || Flag(v),
            ["s", "knee"] => clear || OneOf(v, "ok", "sore", "bad"),
            ["s", "min"] => clear || Number(v, 0, 600),
            ["s", "km"] => clear || Number(v, 0, 100),
            ["s", "ex", var id, "kg"] => Id().IsMatch(id) && (clear || Number(v, 0, 500)),
            ["s", "ex", var id, "r"] => Id().IsMatch(id) && (clear || Whole(v, 0, 600)),
            ["s", "ex", var id, "ok"] => Id().IsMatch(id) && (clear || Flag(v)),
            ["foods", var id] => Id().IsMatch(id) && (clear || Food(v)),
            ["pain", var area] => Id().IsMatch(area) && (clear || Pain(v)),
            _ => false
        };
    }

    private static bool ProfileField(string[] keys, JsonElement v)
    {
        var clear = v.ValueKind == JsonValueKind.Null;
        return keys switch
        {
            ["height"] => Number(v, 130, 220),
            ["start"] => Number(v, 40, 300),
            ["goal"] => Number(v, 45, 250),
            ["age"] => clear || Whole(v, 18, 90),
            ["sex"] => clear || OneOf(v, "m", "f"),
            ["act"] => Number(v, 1.2m, 2),
            ["pace"] => Number(v, .05m, .35m),
            ["adj"] => clear || Whole(v, -1500, 1500),
            ["adjDate"] => clear || Date(v),
            ["steps"] => Whole(v, 0, 100_000),
            ["startDate"] => Date(v),
            ["knee"] => clear || Flag(v),
            ["bench"] => clear || Number(v, 10, 90),
            ["habits"] => List(v, 12, x => Only(x, "id", "n", "off") && Text(x, "id", 40) && Id().IsMatch(x.GetProperty("id").GetString()!) &&
                Text(x, "n", 40) && (!x.TryGetProperty("off", out var off) || Flag(off))),
            ["foods"] => List(v, 20, Food),
            _ => false
        };
    }

    private static bool Number(JsonElement v, decimal min, decimal max) =>
        v.ValueKind == JsonValueKind.Number && v.TryGetDecimal(out var n) && n >= min && n <= max;
    private static bool Whole(JsonElement v, int min, int max) => Number(v, min, max) && v.GetDecimal() % 1 == 0;
    private static bool Flag(JsonElement v) => v.ValueKind is JsonValueKind.True or JsonValueKind.False;
    private static bool OneOf(JsonElement v, params string[] allowed) => v.ValueKind == JsonValueKind.String && allowed.Contains(v.GetString());
    private static bool Date(JsonElement v) => v.ValueKind == JsonValueKind.String &&
        DateOnly.TryParseExact(v.GetString(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _);
    private static bool Text(JsonElement v, string name, int max) => v.TryGetProperty(name, out var text) &&
        text.ValueKind == JsonValueKind.String && text.GetString()!.Trim().Length > 0 && text.GetString()!.Length <= max;
    private static bool Only(JsonElement v, params string[] names) =>
        v.ValueKind == JsonValueKind.Object && v.EnumerateObject().All(x => names.Contains(x.Name));
    private static bool List(JsonElement v, int max, Func<JsonElement, bool> valid) =>
        v.ValueKind == JsonValueKind.Array && v.GetArrayLength() <= max && v.EnumerateArray().All(valid);
    /// <summary>One sore area: how bad, how it feels, warning signs, a note and the mark on the drawing. 0 means it has gone.</summary>
    private static bool Pain(JsonElement v)
    {
        if (!Only(v, "v", "t", "o", "w", "c", "n", "x", "y", "b") || !v.TryGetProperty("v", out var level) || !Whole(level, 0, 10)) return false;
        bool Optional(string name, Func<JsonElement, bool> valid) => !v.TryGetProperty(name, out var value) || valid(value);
        return Optional("t", x => OneOf(x, "sharp", "ache", "burn", "tight", "throb", "tingle"))
            && Optional("o", x => OneOf(x, "training", "injury", "slow", "unsure"))
            && Optional("w", x => List(x, 12, id => id.ValueKind == JsonValueKind.String && Id().IsMatch(id.GetString()!)))
            && Optional("c", Flag) && Optional("b", Flag) && Optional("n", _ => Text(v, "n", 300))
            && Optional("x", x => Whole(x, 0, 200)) && Optional("y", y => Whole(y, 0, 440));
    }
    private static bool Food(JsonElement v) => Only(v, "n", "k", "p") && Text(v, "n", 120) &&
        v.TryGetProperty("k", out var k) && Number(k, 0, 5000) && v.TryGetProperty("p", out var p) && Number(p, 0, 400);
}
