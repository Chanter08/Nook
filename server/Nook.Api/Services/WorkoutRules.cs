using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Nook.Api.Services;

/// <summary>Kind is null for a normal set, otherwise "warmup", "drop" or "failure". Kg is the weight moved, or the help on an assisted exercise.</summary>
public sealed record WorkoutSet(string? Kind, decimal? Kg, int? Reps, int? Seconds, decimal? Km, decimal? Rpe);
/// <summary>Name is what the other app called it. The browser matches it to Nook's own exercise list.</summary>
public sealed record WorkoutExercise(string Name, List<WorkoutSet> Sets);
/// <summary>Start is the local time on the clock in the gym, as 2027-01-04T18:30. It has no time zone, because the other app does not say.</summary>
public sealed record Workout(string Start, int? Minutes, string? Title, List<WorkoutExercise> Exercises);

/// <summary>What an imported workout may hold, and its limits.</summary>
public static class WorkoutRules
{
    /// <summary>In one request. A longer history is sent in parts.</summary>
    public const int MaxWorkouts = 200;
    public const int MaxStored = 10_000;
    private static readonly string[] Kinds = ["warmup", "drop", "failure"];
    private static readonly JsonSerializerOptions Compact = new(JsonSerializerDefaults.Web) { DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull };

    public static bool Valid(Workout? x, DateTime nowUtc) =>
        x is { Exercises: { Count: > 0 and <= 60 } } && StartOf(x) is { } start && start >= new DateTime(2000, 1, 1) && start <= nowUtc.AddDays(1) &&
        x.Minutes is null or (>= 0 and <= 1440) && x.Title is null or { Length: <= 120 } && x.Exercises.All(Valid);
    private static bool Valid(WorkoutExercise? x) =>
        x is { Sets: { Count: > 0 and <= 100 } } && !string.IsNullOrWhiteSpace(x.Name) && x.Name.Length <= 120 && x.Sets.All(Valid);
    private static bool Valid(WorkoutSet? x) =>
        x is not null && (x.Kind is null || Kinds.Contains(x.Kind)) && x.Kg is null or (>= 0 and <= 1000) && x.Reps is null or (>= 0 and <= 10_000) &&
        x.Seconds is null or (>= 0 and <= 86_400) && x.Km is null or (>= 0 and <= 1000) && x.Rpe is null or (>= 0 and <= 10);

    public static DateTime? StartOf(Workout x) =>
        DateTime.TryParseExact(x.Start, "yyyy-MM-dd'T'HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out var start) ? start : null;
    public static string Write(Workout workout) => JsonSerializer.Serialize(workout, Compact);
}
