using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.Models;

namespace Nook.Api.Services;

public sealed record ExpiringIngredient(string Name, DateOnly ExpiryDate);
public sealed record MealSuggestion(int RecipeId, string Name, string? ImageUrl,
    int Servings, int TotalTimeMinutes, int Score, int AvailablePercent,
    string[] MissingIngredients, string[] UnverifiedIngredients, ExpiringIngredient[] ExpiringIngredients,
    string[] AssumedStaples, WebRecipe? WebRecipe = null,
    string[]? MatchedMainIngredients = null, int MainIngredientCoverage = 0, string[]? PossibleSubstitutions = null);

/// <summary>Read-only ranking of saved recipes against current pantry stock.</summary>
public sealed class MealSuggestionService(NookDbContext db)
{
    public static Task<List<Recipe>> LoadRecipesAsync(NookDbContext db, CancellationToken ct) =>
        db.Recipes.AsNoTracking().Where(r => !r.IsArchived)
            .Include(r => r.RecipeIngredients).ThenInclude(i => i.Ingredient)
            .Include(r => r.RecipeRecipeTypes).ThenInclude(t => t.RecipeType)
            .Include(r => r.RecipeCuisines).ThenInclude(c => c.Cuisine)
            .AsSplitQuery().ToListAsync(ct);

    public async Task<MealSuggestion[]> SuggestAsync(DateOnly date, string? mealType,
        string mode, int maxMissing, DateOnly today, CancellationToken ct = default, bool assumeStaples = true, IReadOnlyList<WebRecipe>? external = null, int offset = 0, bool includeNearMatches = false, string? query = null)
    {
        var pantry = await db.PantryItems.AsNoTracking().ToListAsync(ct);
        var recipes = await LoadRecipesAsync(db, ct);
        var recipeById = recipes.ToDictionary(r => r.RecipeId);
        // Reserve known stock for existing uncooked meals in the planning window.
        var horizon = date > today.AddDays(7) ? date : today.AddDays(7);
        var planned = await db.MealPlanEntries.AsNoTracking()
            .Where(p => p.PlanDate >= today && p.PlanDate <= horizon &&
                !db.CookedRecipes.Any(c => c.MealPlanEntryId == p.MealPlanEntryId && c.UndoneAtUtc == null))
            .OrderBy(p => p.PlanDate).ThenBy(p => p.MealPlanEntryId).ToListAsync(ct);
        var stock = pantry.Where(p => p.Quantity > 0)
            .ToDictionary(p => p.PantryItemId, p => p.Quantity!.Value);
        foreach (var entry in planned)
            if (recipeById.TryGetValue(entry.RecipeId, out var recipe))
                Evaluate(recipe, pantry, stock, entry.PlanDate, mode, assumeStaples: assumeStaples, plannedServings: entry.PlannedServings);

        var cutoff = DateTime.UtcNow.AddDays(-14);
        var recent = (await db.CookedRecipes.AsNoTracking()
            .Where(c => c.UndoneAtUtc == null && c.CookedAtUtc >= cutoff)
            .Select(c => c.RecipeId).Distinct().ToListAsync(ct)).ToHashSet();
        // Include already planned recipes when preventing duplicates, even if cooked.
        var existing = await db.MealPlanEntries.AsNoTracking()
            .Where(p => p.PlanDate == date && p.MealType == mealType)
            .Select(p => p.RecipeId).ToListAsync(ct);

        var browse = mode == "discover";
        if (external is not null)
        {
            var savedNames = recipes.Select(r => RecipeCookingService.NormalizeName(r.Name)).ToHashSet();
            var evaluated = external.Where(r => (browse || r.HasIngredientData) && !savedNames.Contains(RecipeCookingService.NormalizeName(r.Recipe.Name)) &&
                    (string.IsNullOrEmpty(mealType) || r.Recipe.MealTypes.Contains(mealType, StringComparer.OrdinalIgnoreCase)) &&
                    (browse || string.IsNullOrEmpty(mealType) || !RecipeCategories.MealSlots.Contains(mealType, StringComparer.OrdinalIgnoreCase) || !RecipeCategories.IsComponent(r.Recipe.MealTypes)))
                .Select(r => (Web: r, Candidate: r.ToCandidate()))
                .Where(r => MatchesQuery(r.Candidate, query))
                .Select(r => {
                    var match = Evaluate(r.Candidate, pantry, new Dictionary<int, decimal>(stock),
                        date, mode, assumeStaples: assumeStaples) with { WebRecipe = r.Web };
                    return browse ? match with { Score = SearchScore(r.Candidate, query) } : match;
                });
            return RankOnline(evaluated, maxMissing, includeNearMatches, offset, browse);
        }

        return recipes.Where(r => (browse || !existing.Contains(r.RecipeId)) &&
                (string.IsNullOrEmpty(mealType) ||
                 r.RecipeRecipeTypes.Any(t => t.RecipeType.Name.Equals(mealType, StringComparison.OrdinalIgnoreCase))) &&
                (browse || string.IsNullOrEmpty(mealType) || !RecipeCategories.MealSlots.Contains(mealType, StringComparer.OrdinalIgnoreCase) || RecipeCategories.SupportsAutomaticMeal(r, mealType)))
            .Where(r => MatchesQuery(r, query))
            .Select(r => {
                var match = Evaluate(r, pantry, new Dictionary<int, decimal>(stock), date, mode, recent.Contains(r.RecipeId), assumeStaples);
                return browse ? match with { Score = SearchScore(r, query) } : match;
            })
            .Where(r => browse || (r.AvailablePercent > 0 && MissingCount(r) <= maxMissing))
            .OrderByDescending(r => r.Score).ThenByDescending(r => r.AvailablePercent)
            .ThenBy(r => r.Name).ThenBy(r => r.RecipeId).Skip(offset).Take(12).ToArray();
    }

    public static MealSuggestion[] RankOnline(IEnumerable<MealSuggestion> evaluated, int maxMissing,
        bool includeNearMatches, int offset = 0, bool browse = false) =>
        evaluated.Where(r => browse || (r.AvailablePercent > 0 && (includeNearMatches || MissingCount(r) <= maxMissing)))
            .GroupBy(r => RecipeCookingService.NormalizeName(r.Name))
            .Select(g => g.OrderBy(r => !browse && MissingCount(r) > maxMissing)
                .ThenByDescending(r => r.WebRecipe?.CanImport ?? false)
                .ThenByDescending(r => r.Score).ThenByDescending(r => r.AvailablePercent)
                .ThenBy(r => r.WebRecipe?.ExternalId, StringComparer.Ordinal).First())
            .OrderBy(r => !browse && MissingCount(r) > maxMissing)
            .ThenByDescending(r => r.Score).ThenByDescending(r => r.AvailablePercent)
            .ThenByDescending(r => r.WebRecipe?.HasIngredientData ?? true)
            .ThenBy(r => r.Name, StringComparer.OrdinalIgnoreCase)
            .ThenBy(r => r.WebRecipe?.ExternalId, StringComparer.Ordinal)
            .Skip(offset).Take(12).ToArray();

    private static string[] SearchTerms(string? query) =>
        (query ?? "").Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

    public static bool MatchesQuery(Recipe recipe, string? query) =>
        SearchTerms(query).All(term => recipe.Name.Contains(term, StringComparison.OrdinalIgnoreCase) ||
            recipe.RecipeIngredients.Any(i => i.Ingredient.Name.Contains(term, StringComparison.OrdinalIgnoreCase)));

    private static int SearchScore(Recipe recipe, string? query) =>
        SearchTerms(query).Count(term => recipe.Name.Contains(term, StringComparison.OrdinalIgnoreCase)) * 10;

    private static int MissingCount(MealSuggestion suggestion) =>
        suggestion.MissingIngredients.Length + suggestion.UnverifiedIngredients.Length;

    // Mutates only the supplied in-memory balance, never the EF entities.
    public static MealSuggestion Evaluate(Recipe recipe, IReadOnlyList<PantryItem> pantry,
        IDictionary<int, decimal> balance, DateOnly date, string mode = "expiry", bool recentlyCooked = false, bool assumeStaples = true, int? plannedServings = null)
    {
        var missing = new List<string>();
        var unknown = new List<string>();
        var expiring = new HashSet<ExpiringIngredient>();
        var assumed = new List<string>();
        var baseServings = recipe.Servings is > 0 ? recipe.Servings.Value : 1;
        var servings = plannedServings ?? baseServings;
        var ratio = (decimal)servings / baseServings;
        var primaryTier = recipe.RecipeIngredients.Select(i => RecipeIngredientMatching.PrimaryTier(i.Ingredient.Name)).DefaultIfEmpty().Max();
        var mainMatches = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var substitutions = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        decimal mainCoverage = 0;
        int mainCount = 0;
        decimal coverage = 0, urgency = 0;
        var count = 0;
        foreach (var ingredient in recipe.RecipeIngredients.OrderBy(i => i.SortOrder))
        {
            var name = ingredient.Ingredient.Name;
            var normalizedName = RecipeCookingService.NormalizeName(name);
            var canonical = RecipeIngredientMatching.Canonical(name);
            var main = primaryTier > 0 && RecipeIngredientMatching.PrimaryTier(name) == primaryTier;
            if (main) mainCount++;
            var staple = StapleGroup(normalizedName);
            // Only assume untracked staples. Explicit stock, including expired or empty
            // rows and common aliases, overrides the assumption.
            var matchingStock = pantry.Where(p =>
            {
                var pantryName = RecipeCookingService.NormalizeName(p.Name);
                return RecipeIngredientMatching.Canonical(p.Name) == canonical ||
                    (assumeStaples && staple is not null && StapleGroup(pantryName) == staple);
            }).ToList();
            if (assumeStaples && staple is not null && matchingStock.Count == 0)
            {
                assumed.Add(name);
                continue;
            }

            count++;
            var potentialSubstitutes = matchingStock.Count == 0
                ? pantry.Where(p => RecipeIngredientMatching.PossibleSubstitute(recipe.Name, name, p.Name)).ToList()
                : new List<PantryItem>();
            var isSubstitute = potentialSubstitutes.Count > 0;
            var candidates = (isSubstitute ? potentialSubstitutes : matchingStock).Where(p => p.ExpiryDate is null || p.ExpiryDate >= date)
                .OrderBy(p => p.ExpiryDate ?? DateOnly.MaxValue).ThenBy(p => p.PantryItemId).ToList();
            var remaining = 1m;
            var hasConvertible = false;
            decimal ingredientUrgency = 0;
            foreach (var item in candidates)
            {
                if (ingredient.Quantity is not > 0) break;
                var required = RecipeCookingService.ConvertForPantry(ingredient.Quantity * ratio, ingredient.Unit, item);
                if (required is not > 0) continue;
                hasConvertible = true;
                if (!balance.TryGetValue(item.PantryItemId, out var available) || available <= 0) continue;
                var needed = remaining * required.Value;
                var used = Math.Min(available, needed);
                var fraction = needed <= available ? remaining : used / required.Value;
                balance[item.PantryItemId] = Math.Max(0, available - used);
                remaining -= fraction;
                if (main && fraction > 0)
                {
                    mainMatches.Add(item.Name);
                    mainCoverage += fraction * (isSubstitute ? 0.65m : 1m);
                }
                if (isSubstitute && fraction > 0) substitutions.Add(item.Name + " may work instead of " + name + "; confirm the cut.");
                if (item.ExpiryDate is { } expiry && expiry.DayNumber - date.DayNumber <= 7 && fraction > 0)
                {
                    expiring.Add(new ExpiringIngredient(name, expiry));
                    var days = expiry.DayNumber - date.DayNumber;
                    ingredientUrgency += fraction * (days <= 1 ? 1m : days <= 3 ? 0.7m : 0.3m);
                }
                if (remaining <= 0.0000001m) { remaining = 0; break; }
            }
            if (!isSubstitute) coverage += 1 - remaining;
            if (isSubstitute && remaining < 1) unknown.Add(name);
            else if (main && remaining == 1 && candidates.Any(p => p.Quantity is null ||
                (balance.TryGetValue(p.PantryItemId, out var qty) && qty > 0)) && (ingredient.Quantity is not > 0 || !hasConvertible))
            {
                // Name matches with unknown amounts are useful leads, not verified coverage.
                foreach (var item in candidates.Where(p => p.Quantity is null || (balance.TryGetValue(p.PantryItemId, out var qty) && qty > 0)))
                {
                    mainMatches.Add(item.Name);
                    if (isSubstitute) substitutions.Add(item.Name + " may work instead of " + name + "; confirm the cut and quantity.");
                }
                mainCoverage += 0.25m;
            }
            urgency += ingredientUrgency;
            if (remaining > 0 && !(isSubstitute && remaining < 1))
            {
                if (candidates.Count > 0 && (ingredient.Quantity is not > 0 || !hasConvertible ||
                    candidates.Any(p => p.Quantity is null))) unknown.Add(name);
                else missing.Add(name);
            }
        }
        var availablePercent = count == 0 ? 0 : (int)Math.Floor(100 * coverage / count);
        var time = (recipe.PrepTimeMinutes ?? 0) + (recipe.CookTimeMinutes ?? 0);
        var availability = count == 0 ? 0 : coverage / count;
        var expiryWeight = mode == "expiry" ? 35m : mode == "available" ? 10m : 20m;
        var availabilityWeight = mode == "available" ? 80m : mode == "quick" ? 50m : mode == "variety" ? 50m : 55m;
        var varietyWeight = mode == "variety" ? 25m : 5m;
        var timeWeight = 100m - expiryWeight - availabilityWeight - varietyWeight;
        // A single urgent ingredient can matter, but partial usage earns partial credit.
        var score = availability * availabilityWeight + Math.Min(1, urgency) * expiryWeight +
            (recentlyCooked ? 0 : varietyWeight) +
            (time > 0 ? Math.Max(0, 1m - time / 120m) * timeWeight : 0);
        return new MealSuggestion(recipe.RecipeId, recipe.Name, recipe.ImageUrl,
            servings, time, (int)Math.Round(score),
            availablePercent, missing.ToArray(), unknown.ToArray(),
            expiring.OrderBy(e => e.ExpiryDate).ThenBy(e => e.Name).ToArray(),
            assumed.Distinct(StringComparer.OrdinalIgnoreCase).ToArray(),
            MatchedMainIngredients: mainMatches.ToArray(), MainIngredientCoverage: mainCount == 0 ? 0 : (int)Math.Round(100 * mainCoverage / mainCount),
            PossibleSubstitutions: substitutions.ToArray());
    }
    // Deliberately narrow defaults: no yeast, flour, butter, eggs or specialty oils.
    private static string? StapleGroup(string name) => name switch
    {
        "water" or "tap water" or "cold water" or "warm water" or "hot water" or
            "lukewarm water" or "boiling water" or "room temperature water" => "water",
        "salt" or "table salt" or "fine salt" or "sea salt" or "fine sea salt" or "salt for the water" => "salt",
        "olive oil" or "extra virgin olive oil" or "extra-virgin olive oil" or "evoo" => "olive oil",
        "black pepper" or "ground black pepper" or "freshly ground black pepper" => "black pepper",
        _ => null
    };
}
