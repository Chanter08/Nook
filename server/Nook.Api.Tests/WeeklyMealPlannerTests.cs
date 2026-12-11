using Nook.Api.Models;
using Nook.Api.Services;

namespace Nook.Api.Tests;

public class WeeklyMealPlannerTests
{
    private static readonly DateOnly Start = new(2026, 12, 14);
    private static Recipe Recipe(int id, string name, int minutes = 20, int? calories = 500, decimal? protein = 30) => new()
    {
        RecipeId = id, Name = name, Servings = 2, PrepTimeMinutes = minutes, CookTimeMinutes = 0,
        Calories = calories, ProteinGrams = protein,
        RecipeRecipeTypes = [new RecipeRecipeType { RecipeType = new RecipeType { Name = "Dinner" } }],
        RecipeIngredients = [new RecipeIngredient { Ingredient = new Ingredient { Name = "Chicken" }, Quantity = 300, Unit = "g" }]
    };
    private static WeeklyPlanOptions Options(int missing = 0) => new(Start, ["Dinner"], [], [], MaxMissing: missing);
    private static PantryItem Stock(decimal amount) => new() { PantryItemId = 1, Name = "Chicken", Unit = "g", Quantity = amount };

    [Fact]
    public void WholeWeekCannotDoubleSpendPantryStock()
    {
        var stock = Stock(300);
        var slots = WeeklyMealPlanner.Build(Options(), [Recipe(1,"A"), Recipe(2,"B")], [stock], [], new HashSet<int>(), new HashSet<int>());
        Assert.Equal(7, slots.Length);
        Assert.Single(slots.Where(x => x.Status == "suggested"));
        Assert.Equal(6, slots.Count(x => x.Status == "unfilled"));
        Assert.Equal(300m, stock.Quantity);
    }

    [Fact]
    public void ExistingDinnerIsPreservedAndStockReserved()
    {
        var planned = new MealPlanEntry { MealPlanEntryId = 1, PlanDate = Start.AddDays(1), MealType = "Dinner", RecipeId = 1 };
        var slots = WeeklyMealPlanner.Build(Options(), [Recipe(1,"A"), Recipe(2,"B")], [Stock(300)], [planned], new HashSet<int>(), new HashSet<int>());
        Assert.Equal("existing", slots[1].Status);
        Assert.DoesNotContain(slots, x => x.Status == "suggested");
        // A cooked meal has already deducted its stock; don't reserve it again.
        var afterCooking = WeeklyMealPlanner.Build(Options(), [Recipe(1,"A"), Recipe(2,"B")], [Stock(300)], [planned], new HashSet<int>{1}, new HashSet<int>());
        Assert.Equal(2, Assert.Single(afterCooking.Where(x => x.Suggestion != null)).Suggestion!.RecipeId);
    }

    [Fact]
    public void DutyDayAndNutritionConstraintsAndSkippedDatesAreHonoured()
    {
        var options = Options(5) with { DutyDates = [Start], DutyMaxMinutes = 30,
            SkipDates = [Start.AddDays(1)], MaxCalories = 600, MinProtein = 25 };
        var slots = WeeklyMealPlanner.Build(options, [Recipe(1,"Slow",45), Recipe(2,"Quick",20), Recipe(3,"Unknown",20,null), Recipe(4,"Low protein",20,500,10)],
            [Stock(600)], [], new HashSet<int>(), new HashSet<int>());
        Assert.Equal(2, slots[0].Suggestion!.RecipeId);
        Assert.Equal("skipped", slots[1].Status);
        Assert.Equal(1, slots[2].Suggestion!.RecipeId);
        Assert.Equal(2, slots.Count(x => x.Status == "suggested"));
    }

    [Fact]
    public void RepeatsAreOptionalAndMissingIngredientsAreExplicit()
    {
        var recipes = new[] { Recipe(1,"A") };
        var slots = WeeklyMealPlanner.Build(Options(5), recipes, [], [], new HashSet<int>(), new HashSet<int>());
        Assert.Single(slots.Where(x => x.Suggestion != null));
        var repeat = WeeklyMealPlanner.Build(Options(5) with { AllowRepeats = true }, recipes, [], [], new HashSet<int>(), new HashSet<int>());
        Assert.All(repeat, x => Assert.Equal("Chicken", Assert.Single(x.Suggestion!.MissingIngredients)));
    }

    [Fact]
    public void ComponentsNeverBecomeAutomaticMealsEvenWithOldDinnerTag()
    {
        var dough = Recipe(1, "Pizza dough");
        dough.RecipeRecipeTypes.Add(new RecipeRecipeType { RecipeType = new RecipeType { Name = "Dough" } });
        var bread = Recipe(2, "Bread");
        bread.RecipeRecipeTypes.Add(new RecipeRecipeType { RecipeType = new RecipeType { Name = "Bread" } });
        var archived = Recipe(3, "Old dough");
        archived.IsArchived = true;
        var main = Recipe(4, "Chicken dinner");
        var slots = WeeklyMealPlanner.Build(Options(5), [dough,bread,archived,main], [Stock(1200)], [], new HashSet<int>(), new HashSet<int>());
        Assert.Equal(4, Assert.Single(slots.Where(x => x.Suggestion != null)).Suggestion!.RecipeId);
        Assert.Equal(new[] {"Side"}, RecipeCategories.FromExternal("side"));
        Assert.Equal(new[] {"Dough"}, RecipeCategories.FromExternal("pizza dough"));
        Assert.Equal(new[] {"Dessert"}, RecipeCategories.FromExternal("dessert"));
    }
}
