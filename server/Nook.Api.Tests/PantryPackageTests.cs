using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.DTOs.Pantry;
using Nook.Api.Models;
using Nook.Api.Services;
using System.Text.Json;

namespace Nook.Api.Tests;

public class PantryPackageTests
{
    [Theory]
    [InlineData("g", 1600, 400, "g", 250, 250, 1350)]
    [InlineData("l", 2, 0.5, "ml", 250, 250, 1750)]
    [InlineData("g", 1600, 400, "cans", 1, 400, 1200)]
    public async Task PackagedStock_CanBeDeductedAndRestored(string stockUnit, double total,
        double size, string recipeUnit, double required, double deduction, double remaining)
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        await using var db = new NookDbContext(new DbContextOptionsBuilder<NookDbContext>()
            .UseSqlite(connection).Options);
        await db.Database.EnsureCreatedAsync();
        var pantry = new PantryService(db);
        var item = await pantry.AddItemAsync(new UpsertPantryItemRequest
        {
            Name = "Tomatoes", Unit = stockUnit, Quantity = (decimal)total,
            PackageType = "can", PackageSize = (decimal)size
        });

        var recipe = new Recipe { Name = "Test recipe", Servings = 1, CreatedDate = DateTime.UtcNow };
        var ingredient = new RecipeIngredient
        {
            Ingredient = new Ingredient { Name = "Tomatoes", DefaultUnit = recipeUnit },
            Quantity = (decimal)required, Unit = recipeUnit, SortOrder = 1
        };
        recipe.RecipeIngredients.Add(ingredient);
        db.Recipes.Add(recipe);
        await db.SaveChangesAsync();

        var cooking = new RecipeCookingService(db);
        var preview = JsonSerializer.SerializeToElement(await cooking.GetPreviewAsync(recipe.RecipeId, 1));
        var suggestion = preview.GetProperty("ingredients")[0];
        Assert.Equal(item.Id, suggestion.GetProperty("suggestedPantryItemId").GetInt32());
        Assert.Equal((decimal)deduction, suggestion.GetProperty("suggestedQuantity").GetDecimal());

        var cooked = JsonSerializer.SerializeToElement(await cooking.CookAsync(recipe.RecipeId,
            new CookRecipeRequest { Servings = 1, Items = [
                new CookIngredientRequest { RecipeIngredientId = ingredient.RecipeIngredientId,
                    PantryItemId = item.Id, Quantity = (decimal)deduction }
            ] }));
        var after = Assert.Single((await pantry.GetPantryAsync()).Items);
        Assert.Equal((decimal)remaining, after.Quantity);
        Assert.Equal(item.PackageSize, after.PackageSize);

        await cooking.UndoAsync(cooked.GetProperty("id").GetInt32());
        Assert.Equal(item.Quantity, Assert.Single((await pantry.GetPantryAsync()).Items).Quantity);
    }

    [Fact]
    public async Task DifferentSizesRemainSeparate_AndMatchingSizesMerge()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        await using var db = new NookDbContext(new DbContextOptionsBuilder<NookDbContext>()
            .UseSqlite(connection).Options);
        await db.Database.EnsureCreatedAsync();
        var pantry = new PantryService(db);
        foreach (var size in new[] { 400m, 200m, 400m })
            await pantry.AddItemAsync(new UpsertPantryItemRequest
            {
                Name = "Tomatoes", Unit = "g", Quantity = size,
                PackageType = "can", PackageSize = size
            });
        var items = (await pantry.GetPantryAsync()).Items;
        Assert.Equal(2, items.Count);
        Assert.Equal(800m, items.Single(x => x.PackageSize == 400m).Quantity);
    }
}
