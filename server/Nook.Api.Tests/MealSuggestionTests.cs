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
}
