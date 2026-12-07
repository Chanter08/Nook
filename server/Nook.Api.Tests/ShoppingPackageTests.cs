using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.DTOs;
using Nook.Api.Models;
using Nook.Api.Services;

namespace Nook.Api.Tests;

public class ShoppingPackageTests
{
    [Fact]
    public async Task PackagedMilk_NormalizesAndMergesOnlyMatchingSizes()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        await using var db = new NookDbContext(new DbContextOptionsBuilder<NookDbContext>()
            .UseSqlite(connection).Options);
        await db.Database.EnsureCreatedAsync();
        var service = new ShoppingService(db);
        foreach (var size in new[] { 0.5m, 1m, 0.5m })
        {
            var result = await service.AddManualItemAsync(new AddShoppingItemRequest
            {
                Name = "Milk", Unit = "l", Quantity = size * 2,
                PackageType = "carton", PackageSize = size
            });
            Assert.True(result.IsSuccess);
        }
        var items = (await service.GetShoppingListAsync()).Items;
        Assert.Equal(2, items.Count);
        var small = items.Single(x => x.PackageSize == 500m);
        Assert.Equal("ml", small.Unit);
        Assert.Equal(2000m, small.Quantity);
        await service.CompleteItemAsync(small.Id);
        Assert.Equal(500m, Assert.Single((await service.GetShoppingListAsync()).CompletedItems).PackageSize);
    }

    [Fact]
    public async Task RecipeQuantity_ReusesUnambiguousPackageWithoutRoundingRequirement()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        await using var db = new NookDbContext(new DbContextOptionsBuilder<NookDbContext>()
            .UseSqlite(connection).Options);
        await db.Database.EnsureCreatedAsync();
        var service = new ShoppingService(db);
        Assert.True((await service.AddManualItemAsync(new AddShoppingItemRequest
        {
            Name = "Tomatoes", Unit = "g", Quantity = 400m,
            PackageType = "can", PackageSize = 400m
        })).IsSuccess);

        var recipe = new Recipe { Name = "Test recipe", CreatedDate = DateTime.UtcNow };
        var ingredient = new RecipeIngredient
        {
            Ingredient = new Ingredient { Name = "Tomatoes", DefaultUnit = "g" },
            Quantity = 200m, Unit = "g", SortOrder = 1
        };
        recipe.RecipeIngredients.Add(ingredient);
        db.Recipes.Add(recipe);
        await db.SaveChangesAsync();

        var result = await service.AddRecipeIngredientsAsync(recipe.RecipeId,
            new AddRecipeToShoppingRequest { RecipeIngredientIds = [ingredient.RecipeIngredientId] });
        Assert.True(result.IsSuccess);
        var item = Assert.Single((await service.GetShoppingListAsync()).Items);
        Assert.Equal(600m, item.Quantity);
        Assert.Equal(400m, item.PackageSize);
    }

    [Fact]
    public async Task InvalidPackageCountsAreRejected()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        await using var db = new NookDbContext(new DbContextOptionsBuilder<NookDbContext>()
            .UseSqlite(connection).Options);
        await db.Database.EnsureCreatedAsync();
        var result = await new ShoppingService(db).AddManualItemAsync(new AddShoppingItemRequest
        {
            Name = "Tomatoes", Unit = "g", Quantity = 450m,
            PackageType = "can", PackageSize = 400m
        });
        Assert.True(result.IsInvalid);
    }
}
