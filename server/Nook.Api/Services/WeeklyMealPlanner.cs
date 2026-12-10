using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.Models;

namespace Nook.Api.Services;

public sealed record WeeklyPlanOptions(DateOnly Start, string[] MealTypes, DateOnly[]? SkipDates,
    DateOnly[]? DutyDates, int MaxMissing = 5, bool AssumeStaples = true,
    int DutyMaxMinutes = 30, int? MaxMinutes = null, int? MaxCalories = null,
    decimal? MinProtein = null, bool AllowRepeats = false, int Seed = 0);
public sealed record WeeklyPlanSlot(DateOnly Date, string MealType, string Status,
    MealSuggestion? Suggestion = null, int? Calories = null, decimal? ProteinGrams = null,
    string? Reason = null);
public sealed record WeeklyPlanSelection(DateOnly Date, string MealType, int RecipeId);
public sealed record WeeklyPlanSave(DateOnly Start, WeeklyPlanSelection[] Entries);

public sealed class WeeklyMealPlanner(NookDbContext db)
{
    public static readonly string[] MealTypes = ["Breakfast", "Lunch", "Dinner", "Snack"];
    public static bool SupportsMeal(Recipe recipe, string mealType) =>
        recipe.RecipeRecipeTypes.Any(t => t.RecipeType.Name.Equals(mealType, StringComparison.OrdinalIgnoreCase));
    public static bool ValidWindow(DateOnly start, DateOnly today) =>
        start >= today && start.DayNumber - today.DayNumber <= 84;

    public async Task<WeeklyPlanSlot[]> DraftAsync(WeeklyPlanOptions options, DateOnly today, CancellationToken ct)
    {
        var pantry = await db.PantryItems.AsNoTracking().ToListAsync(ct);
        var recipes = await MealSuggestionService.LoadRecipesAsync(db, ct);
        var end = options.Start.AddDays(6);
        var existing = await db.MealPlanEntries.AsNoTracking()
            .Where(p => p.PlanDate >= today && p.PlanDate <= end)
            .OrderBy(p => p.PlanDate).ThenBy(p => p.MealPlanEntryId).ToListAsync(ct);
        var cookedIds = (await db.CookedRecipes.AsNoTracking()
            .Where(c => c.UndoneAtUtc == null && c.MealPlanEntryId != null &&
                db.MealPlanEntries.Any(p => p.MealPlanEntryId == c.MealPlanEntryId && p.PlanDate >= today && p.PlanDate <= end))
            .Select(c => c.MealPlanEntryId!.Value).Distinct().ToListAsync(ct)).ToHashSet();
        var cutoff = DateTime.UtcNow.AddDays(-14);
        var recent = (await db.CookedRecipes.AsNoTracking()
            .Where(c => c.UndoneAtUtc == null && c.CookedAtUtc >= cutoff)
            .Select(c => c.RecipeId).Distinct().ToListAsync(ct)).ToHashSet();
        return Build(options, recipes, pantry, existing, cookedIds, recent);
    }

    public static WeeklyPlanSlot[] Build(WeeklyPlanOptions options, IReadOnlyList<Recipe> recipes,
        IReadOnlyList<PantryItem> pantry, IReadOnlyList<MealPlanEntry> existing,
        IReadOnlySet<int> cookedIds, IReadOnlySet<int> recentlyCooked)
    {
        var balance = pantry.Where(p => p.Quantity > 0).ToDictionary(p => p.PantryItemId, p => p.Quantity!.Value);
        var byId = recipes.ToDictionary(r => r.RecipeId);
        // Reserve existing meals first, including days before the proposed week.
        // This is intentionally conservative: a draft cannot consume already-promised ingredients.
        foreach (var entry in existing.OrderBy(p => p.PlanDate).ThenBy(p => p.MealPlanEntryId))
            if (!cookedIds.Contains(entry.MealPlanEntryId) && byId.TryGetValue(entry.RecipeId, out var saved))
                MealSuggestionService.Evaluate(saved, pantry, balance, entry.PlanDate, assumeStaples: options.AssumeStaples);

        var used = existing.Where(p => p.PlanDate >= options.Start && p.PlanDate < options.Start.AddDays(7))
            .Select(p => p.RecipeId).ToHashSet();
        var skip = (options.SkipDates ?? []).ToHashSet();
        var duty = (options.DutyDates ?? []).ToHashSet();
        var random = new Random(options.Seed);
        var slots = new List<WeeklyPlanSlot>();
        for (var day = 0; day < 7; day++)
        {
            var date = options.Start.AddDays(day);
            foreach (var type in MealTypes.Where(t => options.MealTypes.Contains(t)))
            {
                if (existing.Any(p => p.PlanDate == date && p.MealType.Equals(type, StringComparison.OrdinalIgnoreCase)))
                {
                    slots.Add(new(date, type, "existing", Reason: "Already planned — kept unchanged."));
                    continue;
                }
                if (skip.Contains(date))
                {
                    slots.Add(new(date, type, "skipped", Reason: "Excluded day."));
                    continue;
                }
                var busy = duty.Contains(date);
                var maxTime = busy ? Math.Min(options.MaxMinutes ?? int.MaxValue, options.DutyMaxMinutes) : options.MaxMinutes;
                var candidates = recipes.Where(r => SupportsMeal(r, type) && r.RecipeIngredients.Count > 0 &&
                    (options.AllowRepeats || !used.Contains(r.RecipeId)) &&
                    (maxTime is null || ((r.PrepTimeMinutes ?? 0) + (r.CookTimeMinutes ?? 0) > 0 &&
                        (r.PrepTimeMinutes ?? 0) + (r.CookTimeMinutes ?? 0) <= maxTime.Value)) &&
                    (options.MaxCalories is null || (r.Calories.HasValue && r.Calories.Value <= options.MaxCalories.Value)) &&
                    (options.MinProtein is null || (r.ProteinGrams.HasValue && r.ProteinGrams.Value >= options.MinProtein.Value)))
                    .OrderBy(r => r.RecipeId)
                    .Select(r => (Recipe: r, Match: MealSuggestionService.Evaluate(r, pantry,
                        new Dictionary<int, decimal>(balance), date, busy ? "quick" : "expiry",
                        recentlyCooked.Contains(r.RecipeId), options.AssumeStaples)))
                    .Where(x => x.Match.MissingIngredients.Length + x.Match.UnverifiedIngredients.Length <= options.MaxMissing)
                    .Select(x => (x.Recipe, x.Match, Rank: x.Match.Score - (used.Contains(x.Recipe.RecipeId) ? 35 : 0)
                        - (recentlyCooked.Contains(x.Recipe.RecipeId) ? 10 : 0)
                        - 2 * (x.Match.MissingIngredients.Length + x.Match.UnverifiedIngredients.Length) + random.Next(0, 9)))
                    .OrderByDescending(x => x.Rank).ThenByDescending(x => x.Match.AvailablePercent)
                    .ThenBy(x => x.Recipe.RecipeId).ToArray();
                if (candidates.Length == 0)
                {
                    slots.Add(new(date, type, "unfilled", Reason: busy
                        ? "No match for the duty-day time limit and filters."
                        : "No match for the selected filters and variety settings."));
                    continue;
                }
                var chosen = candidates[0];
                // Commit only this candidate's allocation to the simulated stock.
                MealSuggestionService.Evaluate(chosen.Recipe, pantry, balance, date,
                    busy ? "quick" : "expiry", recentlyCooked.Contains(chosen.Recipe.RecipeId), options.AssumeStaples);
                used.Add(chosen.Recipe.RecipeId);
                slots.Add(new(date, type, "suggested", chosen.Match, chosen.Recipe.Calories, chosen.Recipe.ProteinGrams));
            }
        }
        return slots.ToArray();
    }
}
