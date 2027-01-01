using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.Models;

namespace Nook.Api.Services;

public sealed record FitnessSnapshot(Guid User, JsonNode? Profile, IReadOnlyDictionary<string, JsonNode> Days);

public sealed record FitnessPerson(Guid Id, string Name, bool CanSeeMine, bool SharesWithMe);

/// <summary>Reads and changes one member's fitness log. Only GetSharedAsync reads someone else's, and only with their consent.</summary>
public sealed class FitnessLog(NookDbContext db)
{
    public async Task<FitnessSnapshot> GetAsync(Guid userId, CancellationToken ct = default)
    {
        var profile = await db.FitnessProfiles.AsNoTracking().FirstOrDefaultAsync(x => x.UserId == userId, ct);
        var days = await db.FitnessDays.AsNoTracking().Where(x => x.UserId == userId).OrderBy(x => x.Date).ToListAsync(ct);
        return new(userId, profile is null ? null : JsonNode.Parse(profile.Data),
            days.ToDictionary(x => x.Date.ToString("yyyy-MM-dd"), x => JsonNode.Parse(x.Data)!));
    }

    /// <summary>Everyone else in the household, and who shares with whom.</summary>
    public async Task<List<FitnessPerson>> PeopleAsync(CurrentMember me, CancellationToken ct = default) =>
        await (from member in db.HouseholdMembers.AsNoTracking()
               join user in db.AppUsers on member.UserId equals user.Id
               where member.HouseholdId == me.HouseholdId && user.Id != me.UserId
               orderby user.DisplayName
               select new FitnessPerson(user.Id, user.DisplayName,
                   db.FitnessShares.Any(x => x.OwnerId == me.UserId && x.ViewerId == user.Id),
                   db.FitnessShares.Any(x => x.OwnerId == user.Id && x.ViewerId == me.UserId))).ToListAsync(ct);

    /// <summary>Someone else's log without their pain notes, or null unless they share it with this member now.</summary>
    public async Task<FitnessSnapshot?> GetSharedAsync(CurrentMember me, Guid ownerId, CancellationToken ct = default)
    {
        if (!(await PeopleAsync(me, ct)).Any(x => x.Id == ownerId && x.SharesWithMe)) return null;
        var log = await GetAsync(ownerId, ct);
        // Pain is health information, so sharing weight and workouts never includes it.
        foreach (var day in log.Days.Values) day.AsObject().Remove("pain");
        return log;
    }

    /// <summary>Lets someone in the household read my log, or stops it. False when they are not in it.</summary>
    public async Task<bool> ShareAsync(CurrentMember me, Guid viewerId, bool on, DateTime now, CancellationToken ct = default)
    {
        if (viewerId == me.UserId || !await db.HouseholdMembers.AnyAsync(x => x.HouseholdId == me.HouseholdId && x.UserId == viewerId, ct)) return false;
        var share = await db.FitnessShares.FirstOrDefaultAsync(x => x.OwnerId == me.UserId && x.ViewerId == viewerId, ct);
        if (on == share is not null) return true;
        if (on) db.FitnessShares.Add(new FitnessShare { OwnerId = me.UserId, ViewerId = viewerId, CreatedAtUtc = now });
        else db.FitnessShares.Remove(share!);
        await db.SaveChangesAsync(ct);
        return true;
    }

    /// <summary>Returns the changed document, or null when a field or value is not allowed.</summary>
    public Task<JsonNode?> ChangeProfileAsync(Guid userId, IReadOnlyDictionary<string, JsonElement> changes, DateTime now, CancellationToken ct = default) =>
        SaveAsync(async () =>
        {
            var row = await db.FitnessProfiles.FirstOrDefaultAsync(x => x.UserId == userId, ct);
            if (FitnessRules.Apply(row?.Data ?? "{}", changes, profile: true) is not { } data) return null;
            if (row is null) db.FitnessProfiles.Add(row = new FitnessProfile { UserId = userId });
            (row.Data, row.UpdatedAtUtc) = (data, now);
            row.Version++;
            return data;
        }, ct);

    public Task<JsonNode?> ChangeDayAsync(Guid userId, DateOnly date, IReadOnlyDictionary<string, JsonElement> changes, DateTime now, CancellationToken ct = default) =>
        SaveAsync(async () =>
        {
            var row = await db.FitnessDays.FirstOrDefaultAsync(x => x.UserId == userId && x.Date == date, ct);
            if (FitnessRules.Apply(row?.Data ?? "{}", changes, profile: false) is not { } data) return null;
            if (row is null) db.FitnessDays.Add(row = new FitnessDay { UserId = userId, Date = date });
            (row.Data, row.UpdatedAtUtc) = (data, now);
            row.Version++;
            return data;
        }, ct);

    /// <summary>Workouts from another app, oldest first.</summary>
    public async Task<List<JsonNode>> WorkoutsAsync(Guid userId, CancellationToken ct = default) =>
        (await db.FitnessWorkouts.AsNoTracking().Where(x => x.UserId == userId).OrderBy(x => x.StartedAt).Select(x => x.Data).ToListAsync(ct))
            .ConvertAll(x => JsonNode.Parse(x)!);

    /// <summary>Adds the workouts, replacing any that started at the same minute. All of them, or none and false when one is not allowed.</summary>
    public async Task<bool> ImportAsync(Guid userId, IReadOnlyList<Workout> workouts, DateTime now, CancellationToken ct = default)
    {
        if (workouts.Count is 0 or > WorkoutRules.MaxWorkouts || !workouts.All(x => WorkoutRules.Valid(x, now))) return false;
        var fresh = workouts.GroupBy(x => WorkoutRules.StartOf(x)!.Value).ToDictionary(x => x.Key, x => WorkoutRules.Write(x.Last()));
        var (first, last) = (fresh.Keys.Min(), fresh.Keys.Max());
        var saved = await db.FitnessWorkouts.Where(x => x.UserId == userId && x.StartedAt >= first && x.StartedAt <= last).ToDictionaryAsync(x => x.StartedAt, ct);
        if (await db.FitnessWorkouts.CountAsync(x => x.UserId == userId, ct) + fresh.Keys.Count(x => !saved.ContainsKey(x)) > WorkoutRules.MaxStored) return false;
        foreach (var (start, data) in fresh)
        {
            if (!saved.TryGetValue(start, out var row)) db.FitnessWorkouts.Add(row = new FitnessWorkout { UserId = userId, StartedAt = start });
            (row.Data, row.ImportedAtUtc) = (data, now);
        }
        await db.SaveChangesAsync(ct);
        return true;
    }

    public async Task RemoveWorkoutsAsync(Guid userId, CancellationToken ct = default)
    {
        db.FitnessWorkouts.RemoveRange(await db.FitnessWorkouts.Where(x => x.UserId == userId).ToListAsync(ct));
        await db.SaveChangesAsync(ct);
    }

    // Two devices can save the same day at once. The later one reads the day again and adds its own fields.
    private async Task<JsonNode?> SaveAsync(Func<Task<string?>> change, CancellationToken ct)
    {
        for (var attempt = 1; ; attempt++)
        {
            db.ChangeTracker.Clear();
            var data = await change();
            if (data is null) return null;
            try
            {
                await db.SaveChangesAsync(ct);
                return JsonNode.Parse(data);
            }
            catch (DbUpdateException) when (attempt < 5) { /* Changed or created at the same moment. */ }
        }
    }
}
