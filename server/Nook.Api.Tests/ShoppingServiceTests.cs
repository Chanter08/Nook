using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.DTOs;
using Nook.Api.Models;
using Nook.Api.Services;

namespace Nook.Api.Tests;

public class ShoppingServiceTests
{
    [Fact]
    public async Task RecipeMilk_MergesWithManualMilk_AndNormalizesLitresToMl()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();

        var options = new DbContextOptionsBuilder<NookDbContext>()
            .UseSqlite(connection)
            .Options;

        await using var db = new NookDbContext(options);
        await db.Database.EnsureCreatedAsync();

        var service = new ShoppingService(db);

        await service.AddManualItemAsync(new AddShoppingItemRequest
        {
            Name = "Milk",
            Quantity = 1m,
            Unit = "l"
        });

        var recipeIngredient = await AddRecipeIngredientAsync(
            db, "Milk", 250m, "ml");

        var result = await service.AddRecipeIngredientsAsync(
            recipeIngredient.RecipeId,
            new AddRecipeToShoppingRequest
            {
                RecipeIngredientIds = [recipeIngredient.RecipeIngredientId]
            });

        db.ChangeTracker.Clear();

        var items = await db.ShoppingListItems
            .AsNoTracking()
            .ToListAsync();

        var item = Assert.Single(items);

        Assert.Equal(1250m, item.Quantity);
        Assert.Equal("ml", item.Unit);
        Assert.Null(item.IngredientId);
        Assert.True(result.Merged == 1);
    }

    [Fact]
    public async Task ManualKilograms_AndGrams_MergeIntoGrams()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();

        var options = new DbContextOptionsBuilder<NookDbContext>()
            .UseSqlite(connection)
            .Options;

        await using var db = new NookDbContext(options);
        await db.Database.EnsureCreatedAsync();

        var service = new ShoppingService(db);

        await service.AddManualItemAsync(new AddShoppingItemRequest
        {
            Name = "Chicken",
            Quantity = 1m,
            Unit = "kg"
        });

        var result = await service.AddManualItemAsync(new AddShoppingItemRequest
        {
            Name = "Chicken",
            Quantity = 500m,
            Unit = "g"
        });

        db.ChangeTracker.Clear();

        var item = Assert.Single(
            await db.ShoppingListItems.AsNoTracking().ToListAsync());

        Assert.Equal(1500m, item.Quantity);
        Assert.Equal("g", item.Unit);
        Assert.True(result.Merged);
    }

    [Fact]
    public async Task SameItem_WithIncompatibleUnits_DoesNotMerge()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();

        var options = new DbContextOptionsBuilder<NookDbContext>()
            .UseSqlite(connection)
            .Options;

        await using var db = new NookDbContext(options);
        await db.Database.EnsureCreatedAsync();

        var service = new ShoppingService(db);

        await service.AddManualItemAsync(new AddShoppingItemRequest
        {
            Name = "Milk",
            Quantity = 1m,
            Unit = "l"
        });

        var recipeIngredient = await AddRecipeIngredientAsync(
            db, "Milk", 250m, "g");

        await service.AddRecipeIngredientsAsync(
            recipeIngredient.RecipeId,
            new AddRecipeToShoppingRequest
            {
                RecipeIngredientIds = [recipeIngredient.RecipeIngredientId]
            });

        db.ChangeTracker.Clear();

        var items = await db.ShoppingListItems
            .AsNoTracking()
            .OrderBy(x => x.Unit)
            .ToListAsync();

        Assert.Equal(2, items.Count);

        Assert.Contains(items, x =>
            x.Unit == "ml" &&
            x.Quantity == 1000m);

        Assert.Contains(items, x =>
            x.Unit == "g" &&
            x.Quantity == 250m);
    }

    [Fact]
    public async Task CompletedItem_IsNotUsedAsMergeTarget()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();

        var options = new DbContextOptionsBuilder<NookDbContext>()
            .UseSqlite(connection)
            .Options;

        await using var db = new NookDbContext(options);
        await db.Database.EnsureCreatedAsync();

        var service = new ShoppingService(db);

        await service.AddManualItemAsync(new AddShoppingItemRequest
        {
            Name = "Milk",
            Quantity = 1m,
            Unit = "l"
        });

        var original = await db.ShoppingListItems.SingleAsync();

        await service.CompleteItemAsync(original.ShoppingListItemId);

        var recipeIngredient = await AddRecipeIngredientAsync(
            db, "Milk", 250m, "ml");

        await service.AddRecipeIngredientsAsync(
            recipeIngredient.RecipeId,
            new AddRecipeToShoppingRequest
            {
                RecipeIngredientIds = [recipeIngredient.RecipeIngredientId]
            });

        db.ChangeTracker.Clear();

        var items = await db.ShoppingListItems
            .AsNoTracking()
            .ToListAsync();

        Assert.Equal(2, items.Count);

        var completed = Assert.Single(items.Where(x => x.IsCompleted));
        var active = Assert.Single(items.Where(x => !x.IsCompleted));

        Assert.Equal(1000m, completed.Quantity);
        Assert.Equal(250m, active.Quantity);
        Assert.NotNull(active.IngredientId);
    }

    [Fact]
    public async Task EditItem_UpdatesSameRowAndPreservesCompletedState()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        await using var db = new NookDbContext(new DbContextOptionsBuilder<NookDbContext>()
            .UseSqlite(connection).Options);
        await db.Database.EnsureCreatedAsync();
        var service = new ShoppingService(db);
        var added = await service.AddManualItemAsync(new AddShoppingItemRequest
        {
            Name = "Milk", Unit = "l", Quantity = 1m, Category = "Groceries", Notes = "old"
        });
        var id = added.ItemId!.Value;
        await service.CompleteItemAsync(id);
        var (updated, error) = await service.UpdateItemAsync(id, new UpdateShoppingItemRequest
        {
            Name = "Oat milk", Unit = "l", Quantity = 1.5m,
            PackageType = "carton", PackageSize = 1m, Category = "Groceries"
        });
        Assert.Null(error);
        Assert.NotNull(updated);
        var list = await service.GetShoppingListAsync();
        Assert.Empty(list.Items);
        var item = Assert.Single(list.CompletedItems);
        Assert.Equal(id, item.Id);
        Assert.Equal("Oat milk", item.Name);
        Assert.Equal(1500m, item.Quantity);
        Assert.Equal("ml", item.Unit);
        Assert.Equal(1000m, item.PackageSize);
        Assert.Null(item.Notes);
        Assert.Equal("Oat milk", (await db.ShoppingCatalogItems.FindAsync(item.ShoppingCatalogItemId))!.Name);
    }

    [Fact]
    public async Task EditItem_InvalidQuantityDoesNotModifyRow_AndMissingIdReturnsNotFound()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        await using var db = new NookDbContext(new DbContextOptionsBuilder<NookDbContext>()
            .UseSqlite(connection).Options);
        await db.Database.EnsureCreatedAsync();
        var service = new ShoppingService(db);
        var added = await service.AddManualItemAsync(new AddShoppingItemRequest { Name = "Eggs", Quantity = 6m });
        var (invalid, error) = await service.UpdateItemAsync(added.ItemId!.Value,
            new UpdateShoppingItemRequest { Name = "Eggs", Quantity = -1m });
        Assert.Null(invalid);
        Assert.NotNull(error);
        Assert.Equal(6m, Assert.Single((await service.GetShoppingListAsync()).Items).Quantity);
        var (missing, missingError) = await service.UpdateItemAsync(99999, new UpdateShoppingItemRequest { Name = "Eggs" });
        Assert.Null(missing);
        Assert.Null(missingError);
    }

    [Theory]
    [InlineData("kg", "g")]
    [InlineData("l", "ml")]
    public async Task QuantityWithoutUnit_DoesNotInheritWeightOrVolumeFromCatalog(string firstUnit, string storedUnit)
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        await using var db = new NookDbContext(new DbContextOptionsBuilder<NookDbContext>()
            .UseSqlite(connection).Options);
        await db.Database.EnsureCreatedAsync();
        var service = new ShoppingService(db);
        await service.AddManualItemAsync(new AddShoppingItemRequest { Name = "Chicken", Quantity = 1m, Unit = firstUnit });

        // "2 chicken" must not become "2 g" and disappear into the 1 kg row.
        await service.AddManualItemAsync(new AddShoppingItemRequest { Name = "Chicken", Quantity = 2m });

        var items = (await service.GetShoppingListAsync()).Items;
        Assert.Equal(2, items.Count);
        Assert.Equal(1000m, items.Single(x => x.Unit == storedUnit).Quantity);
        Assert.Equal(2m, items.Single(x => x.Unit == null).Quantity);
    }

    [Fact]
    public async Task RecipeIngredients_AreScaledToTheRequestedServings()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        await using var db = new NookDbContext(new DbContextOptionsBuilder<NookDbContext>()
            .UseSqlite(connection).Options);
        await db.Database.EnsureCreatedAsync();
        var service = new ShoppingService(db);
        var ingredient = await AddRecipeIngredientAsync(db, "Rice", 0.3m, "kg");
        var recipe = await db.Recipes.SingleAsync();
        recipe.Servings = 4;
        await db.SaveChangesAsync();

        var result = await service.AddRecipeIngredientsAsync(recipe.RecipeId,
            new AddRecipeToShoppingRequest { RecipeIngredientIds = [ingredient.RecipeIngredientId], Servings = 6 });
        Assert.True(result.IsSuccess);
        Assert.Equal(450m, Assert.Single((await service.GetShoppingListAsync()).Items).Quantity);

        Assert.True((await service.AddRecipeIngredientsAsync(recipe.RecipeId,
            new AddRecipeToShoppingRequest { RecipeIngredientIds = [ingredient.RecipeIngredientId], Servings = 0 })).IsInvalidSelection);
    }

    [Fact]
    public async Task QuantityWithoutUnit_StillReusesCountUnitsFromCatalog()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        await using var db = new NookDbContext(new DbContextOptionsBuilder<NookDbContext>()
            .UseSqlite(connection).Options);
        await db.Database.EnsureCreatedAsync();
        var service = new ShoppingService(db);
        await service.AddManualItemAsync(new AddShoppingItemRequest { Name = "Eggs", Quantity = 6m, Unit = "each" });
        await service.AddManualItemAsync(new AddShoppingItemRequest { Name = "Eggs", Quantity = 2m });

        Assert.Equal(8m, Assert.Single((await service.GetShoppingListAsync()).Items).Quantity);
    }

    private static async Task<RecipeIngredient> AddRecipeIngredientAsync(
        NookDbContext db,
        string name,
        decimal quantity,
        string unit)
    {
        var ingredient = new Ingredient
        {
            Name = name,
            DefaultUnit = unit
        };

        var recipe = new Recipe
        {
            Name = $"Recipe with {name}",
            CreatedDate = DateTime.UtcNow,
            IsArchived = false
        };

        var recipeIngredient = new RecipeIngredient
        {
            Ingredient = ingredient,
            Quantity = quantity,
            Unit = unit,
            SortOrder = 1
        };

        recipe.RecipeIngredients.Add(recipeIngredient);

        db.Recipes.Add(recipe);
        await db.SaveChangesAsync();

        return recipeIngredient;
    }
}