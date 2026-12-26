using Nook.Api.Models;

namespace Nook.Api.Services;

public static class RecipeCategories
{
    public static readonly string[] MealSlots = ["Breakfast", "Lunch", "Dinner", "Snack"];
    public static readonly string[] Components = ["Bread", "Dough", "Side", "Sauce", "Spread", "Dessert", "Drink", "Marinade", "Condiment", "Dip", "Baking", "Coffee"];
    public static bool IsComponent(IEnumerable<string> categories) =>
        categories.Any(c => Components.Contains(c, StringComparer.OrdinalIgnoreCase));
    public static bool SupportsAutomaticMeal(Recipe recipe, string mealType)
    {
        var categories = recipe.RecipeRecipeTypes.Select(t => t.RecipeType.Name).ToArray();
        return !recipe.IsArchived && !IsComponent(categories) && categories.Contains(mealType, StringComparer.OrdinalIgnoreCase);
    }

    public static List<string> FromExternal(string? category) => category?.Trim().ToLowerInvariant() switch
    {
        "breakfast" or "brunch" => ["Breakfast"],
        "lunch" => ["Lunch"],
        "dinner" or "main" or "main_course" or "main course" or "soup" or "salad" or "stew" => ["Lunch", "Dinner"],
        "bread" or "breads" or "bagel" or "bagels" => ["Bread"],
        "dough" or "pizza dough" => ["Dough"],
        "side" or "side dish" or "side_dish" or "starter" or "appetizer" => ["Side"],
        "sauce" or "gravy" or "dressing" => ["Sauce"],
        "spread" or "dip" or "schmear" or "condiment" => ["Spread"],
        "dessert" or "sweet" => ["Dessert"],
        "drink" or "beverage" => ["Drink"],
        "coffee" => ["Coffee"],
        "marinade" => ["Marinade"],
        "baking" => ["Baking"],
        "snack" => ["Snack"],
        _ => []
    };
}
