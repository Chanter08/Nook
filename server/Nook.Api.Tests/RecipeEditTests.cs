using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.DTOs;
using Nook.Api.Endpoints;
using Nook.Api.Models;

namespace Nook.Api.Tests;

public class RecipeEditTests
{
    private static CreateRecipeRequest Request(string name, string[] types, params (string Name, decimal Quantity)[] ingredients) => new()
    {
        Name = name, Servings = 2, MealTypes = [.. types],
        Ingredients = ingredients.Select(i => new CreateRecipeIngredientRequest { Name = i.Name, Quantity = i.Quantity, Unit = "g" }).ToList(),
        Steps = [new CreateRecipeStepRequest { Instruction = "Cook " + name }]
    };

    [Fact]
    public async Task EditingReplacesContentAndKeepsTheRecipeIdAndSharedIngredients()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        var options = new DbContextOptionsBuilder<NookDbContext>().UseSqlite(connection).Options;
        int id;
        await using (var db = new NookDbContext(options))
        {
            await db.Database.EnsureCreatedAsync();
            db.RecipeTypes.Add(new RecipeType { Name = "Test lunch" });
            db.RecipeTypes.Add(new RecipeType { Name = "Test dinner" });
            db.RecipeTypes.Add(new RecipeType { Name = "Test snack" });
            await db.SaveChangesAsync();
            var recipe = await RecipeEndpoints.BuildRecipeAsync(Request("Rice", ["Test lunch", "Test dinner"], ("Rice", 100), ("Salt", 2)), db);
            db.Recipes.Add(recipe);
            await db.SaveChangesAsync();
            id = recipe.RecipeId;
        }
        await using (var db = new NookDbContext(options))
        {
            Assert.True(await RecipeEndpoints.ApplyRecipeAsync(id,
                Request("Fried rice", ["Test dinner", "Test snack"], ("rice", 250), ("Egg", 60)), db));
            Assert.False(await RecipeEndpoints.ApplyRecipeAsync(id + 1000, Request("Missing", [], ("Rice", 1)), db));
        }
        await using (var db = new NookDbContext(options))
        {
            var saved = await db.Recipes.Include(r => r.RecipeIngredients).ThenInclude(i => i.Ingredient)
                .Include(r => r.RecipeSteps).Include(r => r.RecipeRecipeTypes).ThenInclude(t => t.RecipeType)
                .SingleAsync();
            Assert.Equal("Fried rice", saved.Name);
            Assert.Equal(new[] { "Rice", "Egg" }, saved.RecipeIngredients.OrderBy(i => i.SortOrder).Select(i => i.Ingredient.Name).ToArray());
            Assert.Equal(250m, saved.RecipeIngredients.Single(i => i.Ingredient.Name == "Rice").Quantity);
            Assert.Equal("Cook Fried rice", Assert.Single(saved.RecipeSteps).Instruction);
            Assert.Equal(new[] { "Test dinner", "Test snack" }, saved.RecipeRecipeTypes.Select(t => t.RecipeType.Name).OrderBy(n => n).ToArray());
            // Matching is case-insensitive, so no second "rice" ingredient appears.
            Assert.Equal(3, await db.Ingredients.CountAsync());
        }
    }

    [Fact]
    public void IncompleteOrOversizedRecipesAreRejected()
    {
        Assert.Null(RecipeEndpoints.ValidationError(Request("Ok", [], ("Rice", 1))));
        Assert.NotNull(RecipeEndpoints.ValidationError(Request(" ", [], ("Rice", 1))));
        Assert.NotNull(RecipeEndpoints.ValidationError(Request("No ingredients", [])));
        Assert.NotNull(RecipeEndpoints.ValidationError(Request("Blank ingredient", [], (" ", 1))));
        Assert.NotNull(RecipeEndpoints.ValidationError(Request("Long", [], (new string('a', 151), 1))));
        Assert.NotNull(RecipeEndpoints.ValidationError(new CreateRecipeRequest { Name = null!, Ingredients = null!, Steps = null! }));
    }
}
