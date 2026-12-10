using Nook.Api.Models;
using Nook.Api.Services;

namespace Nook.Api.Tests;

public class MealSuggestionTests
{
    private static readonly DateOnly Date = new(2026, 12, 7);
    private static Recipe Recipe(decimal quantity, string unit = "g") => new()
    {
        Name = "Tomato recipe", Servings = 2,
        RecipeIngredients = [new RecipeIngredient
        {
            Ingredient = new Ingredient { Name = "Tomatoes" }, Quantity = quantity, Unit = unit
        }]
    };

    [Fact]
    public void UsesEarliestExpiryAcrossBatchesWithoutDeductingRealStock()
    {
        var pantry = new List<PantryItem>
        {
            new() { PantryItemId = 1, Name = "Tomatoes", Quantity = 200, Unit = "g", ExpiryDate = Date },
            new() { PantryItemId = 2, Name = "Tomatoes", Quantity = 1, Unit = "kg", ExpiryDate = Date.AddDays(10) }
        };
        var balance = new Dictionary<int, decimal> { [1] = 200, [2] = 1 };
        var result = MealSuggestionService.Evaluate(Recipe(600), pantry, balance, Date);
        Assert.Equal(100, result.AvailablePercent);
        Assert.Single(result.ExpiringIngredients);
        Assert.Empty(result.MissingIngredients);
        Assert.Equal(0m, balance[1]);
        Assert.Equal(0.6m, decimal.Round(balance[2], 8));
        Assert.Equal(200m, pantry[0].Quantity);
    }

    [Fact]
    public void ExcludesExpiredStockAndAccountsForReservations()
    {
        var pantry = new List<PantryItem>
        {
            new() { PantryItemId = 1, Name = "Tomatoes", Quantity = 1000, Unit = "g", ExpiryDate = Date.AddDays(-1) },
            new() { PantryItemId = 2, Name = "Tomatoes", Quantity = 400, Unit = "g" }
        };
        var balance = new Dictionary<int, decimal> { [1] = 1000, [2] = 400 };
        MealSuggestionService.Evaluate(Recipe(200), pantry, balance, Date);
        var result = MealSuggestionService.Evaluate(Recipe(400), pantry, balance, Date);
        Assert.Equal(50, result.AvailablePercent);
        Assert.Single(result.MissingIngredients);
        Assert.Empty(result.ExpiringIngredients);
    }

    [Fact]
    public void ConvertsKnownPackageSizesButDoesNotGuessDensity()
    {
        var pantry = new List<PantryItem>
        {
            new() { PantryItemId = 1, Name = "Tomatoes", Quantity = 800, Unit = "g", PackageType = "can", PackageSize = 400 }
        };
        var balance = new Dictionary<int, decimal> { [1] = 800 };
        Assert.Equal(100, MealSuggestionService.Evaluate(Recipe(1, "can"), pantry, balance, Date).AvailablePercent);
        Assert.Equal(400m, balance[1]);
        var unknown = MealSuggestionService.Evaluate(Recipe(100, "ml"), pantry, balance, Date);
        Assert.Single(unknown.UnverifiedIngredients);
        Assert.Equal(0, unknown.AvailablePercent);
    }
    [Fact]
    public void UntrackedStaplesDoNotReduceCoverageOrConsumeMissingAllowance()
    {
        var recipe = Recipe(600);
        foreach (var name in new[] { "Water", "Fine sea salt", "Extra virgin olive oil", "Black pepper", "Instant dry yeast" })
            recipe.RecipeIngredients.Add(new RecipeIngredient
            {
                Ingredient = new Ingredient { Name = name }, Quantity = 5, Unit = "g"
            });
        var pantry = new List<PantryItem>
        {
            new() { PantryItemId = 1, Name = "Tomatoes", Quantity = 600, Unit = "g" }
        };
        var result = MealSuggestionService.Evaluate(recipe, pantry,
            new Dictionary<int, decimal> { [1] = 600 }, Date);
        Assert.Equal(50, result.AvailablePercent);
        Assert.Equal(4, result.AssumedStaples.Length);
        Assert.Equal("Instant dry yeast", Assert.Single(result.MissingIngredients));
        Assert.Empty(result.UnverifiedIngredients);
        var strict = MealSuggestionService.Evaluate(recipe, pantry,
            new Dictionary<int, decimal> { [1] = 600 }, Date, assumeStaples: false);
        Assert.Equal(16, strict.AvailablePercent);
        Assert.Equal(5, strict.MissingIngredients.Length);
        Assert.Empty(strict.AssumedStaples);
    }

    [Fact]
    public void ExplicitlyTrackedStaplesOverrideAssumptionEvenWhenExpired()
    {
        var recipe = Recipe(100);
        recipe.RecipeIngredients.Add(new RecipeIngredient
        {
            Ingredient = new Ingredient { Name = "Fine sea salt" }, Quantity = 5, Unit = "g"
        });
        var pantry = new List<PantryItem>
        {
            new() { PantryItemId = 1, Name = "Tomatoes", Quantity = 100, Unit = "g" },
            new() { PantryItemId = 2, Name = "Salt", Quantity = 10, Unit = "g", ExpiryDate = Date.AddDays(-1) }
        };
        var result = MealSuggestionService.Evaluate(recipe, pantry,
            new Dictionary<int, decimal> { [1] = 100, [2] = 10 }, Date);
        Assert.Equal(50, result.AvailablePercent);
        Assert.Equal("Fine sea salt", Assert.Single(result.MissingIngredients));
        Assert.Empty(result.AssumedStaples);
        pantry[1].ExpiryDate = Date;
        var available = MealSuggestionService.Evaluate(recipe, pantry,
            new Dictionary<int, decimal> { [1] = 100, [2] = 10 }, Date);
        Assert.Equal(100, available.AvailablePercent);
        Assert.Empty(available.MissingIngredients);
    }

    [Fact]
    public void AssumedStaplesAloneDoNotCreateArtificialPantryMatches()
    {
        var recipe = new Recipe { Name = "Salt water" };
        recipe.RecipeIngredients.Add(new RecipeIngredient
        {
            Ingredient = new Ingredient { Name = "Water" }, Quantity = 100, Unit = "ml"
        });
        var result = MealSuggestionService.Evaluate(recipe, Array.Empty<PantryItem>(),
            new Dictionary<int, decimal>(), Date);
        Assert.Equal(0, result.AvailablePercent);
        Assert.Single(result.AssumedStaples);
        Assert.Empty(result.MissingIngredients);
    }
    [Fact]
    public void OnlineCatalogueParsesLicensedRecipeAndUsesExistingScoring()
    {
        using var doc = System.Text.Json.JsonDocument.Parse("""
        {"license":"CC BY-SA 4.0","recipes":[{"slug":"tomato-rice","name":{"en":"Tomato rice"},
        "category":"main","baseServings":2,"prepMinutes":5,"cookMinutes":15,
        "nutritionPerServing":{"calories":300,"protein":5,"fat":4,"carbs":50},
        "ingredients":[{"name":{"en":"Tomatoes"},"quantity":200,"unit":"g"},{"name":{"en":"Salt"},"unit":"toTaste"}],
        "steps":[{"text":{"en":"Cook the tomatoes and season."}}]}]}
        """);
        var external = Assert.Single(WebRecipeCatalog.Parse(doc.RootElement));
        Assert.Equal("tomato-rice", external.ExternalId);
        Assert.Contains("Dinner", external.Recipe.MealTypes);
        Assert.Equal(300, external.Recipe.Calories);
        var pantry = new List<PantryItem>
        {
            new() { PantryItemId = 1, Name = "Tomatoes", Quantity = 200, Unit = "g", ExpiryDate = Date }
        };
        var match = MealSuggestionService.Evaluate(external.ToCandidate(), pantry,
            new Dictionary<int, decimal> { [1] = 200 }, Date);
        Assert.Equal(100, match.AvailablePercent);
        Assert.Single(match.ExpiringIngredients);
        Assert.Single(match.AssumedStaples);
        Assert.Empty(match.MissingIngredients);
    }

    [Fact]
    public void OnlineCatalogueRejectsUnlicensedData()
    {
        using var doc = System.Text.Json.JsonDocument.Parse("""{"license":"unknown","recipes":[]}""");
        Assert.Throws<InvalidDataException>(() => WebRecipeCatalog.Parse(doc.RootElement));
    }

    private static MealSuggestion Candidate(string name, int score, int missing, int coverage = 50) =>
        new(0, name, null, 2, 20, score, coverage,
            Enumerable.Repeat("Missing", missing).ToArray(), [], [], []);

    [Fact]
    public void OnlineRankingKeepsStrictMatchesFirstAndLabelsNearMatchesByMissingCount()
    {
        var strict = Candidate("Tomato rice", 40, 2);
        var duplicate = Candidate("Tomato rice", 90, 4);
        var near = Candidate("Tomato pasta", 80, 3);
        var noMatch = Candidate("Unrelated recipe", 100, 4, 0);
        var input = new[] { duplicate, near, strict, noMatch };
        Assert.Equal(strict, Assert.Single(MealSuggestionService.RankOnline(input, 2, false)));
        Assert.Equal(new[] { strict, near }, MealSuggestionService.RankOnline(input, 2, true));
    }

    [Fact]
    public void OnlineRankingPagesWithoutRepeatingRecipesAndStopsAtEnd()
    {
        var input = Enumerable.Range(1, 25).Select(i => Candidate("Recipe " + i, 50, 1)).ToArray();
        var first = MealSuggestionService.RankOnline(input, 2, false);
        var second = MealSuggestionService.RankOnline(input, 2, false, 12);
        var third = MealSuggestionService.RankOnline(input, 2, false, 24);
        Assert.Equal(12, first.Length);
        Assert.Equal(12, second.Length);
        Assert.Single(third);
        Assert.Equal(25, first.Concat(second).Concat(third).Select(r => r.Name).Distinct().Count());
        Assert.Empty(MealSuggestionService.RankOnline(input, 2, false, 25));
    }

    [Fact]
    public void DiscoverySearchMatchesNameAndIngredientTerms()
    {
        var recipe = Recipe(100);
        Assert.True(MealSuggestionService.MatchesQuery(recipe, "TOMATO recipe"));
        Assert.True(MealSuggestionService.MatchesQuery(recipe, "tomatoes"));
        Assert.False(MealSuggestionService.MatchesQuery(recipe, "chicken"));
        Assert.True(MealSuggestionService.MatchesQuery(recipe, null));
    }

    [Fact]
    public void DiscoveryIncludesRecipesWithoutPantryMatches()
    {
        var zero = Candidate("Curry", 10, 4, 0);
        Assert.Empty(MealSuggestionService.RankOnline(new[] { zero }, 2, false));
        Assert.Equal(zero, Assert.Single(MealSuggestionService.RankOnline(new[] { zero }, 2, false, browse: true)));
    }
}
