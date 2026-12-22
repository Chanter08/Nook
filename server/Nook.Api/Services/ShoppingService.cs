using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.DTOs;
using Nook.Api.Models;
using Nook.Api.DTOs.Shopping;

namespace Nook.Api.Services;

public class ShoppingService
{
    private readonly NookDbContext _db;

    public ShoppingService(NookDbContext db)
    {
        _db = db;
    }

    public async Task<ShoppingListResponse> GetShoppingListAsync(CancellationToken ct = default)
    {
        var shoppingList = await _db.ShoppingLists
            .AsNoTracking()
            .FirstOrDefaultAsync(x => !x.IsArchived && x.Name == "Shopping", ct);

        if (shoppingList is null)
        {
            return new ShoppingListResponse
            {
                Id = 0,
                Name = "Shopping",
                ItemCount = 0,
                CompletedCount = 0
            };
        }

        // Read both states in one query. A concurrent check/uncheck must not
        // make an item disappear between separate active/completed queries.
        var rows = await _db.ShoppingListItems
            .AsNoTracking()
            .Where(x => x.ShoppingListId == shoppingList.ShoppingListId)
            .ToListAsync(ct);

        var items = rows.Where(x => !x.IsCompleted)
            .OrderBy(x => x.CreatedDate).ThenBy(x => x.ShoppingListItemId)
            .Select(ToResponse).ToList();
        var completedItems = rows.Where(x => x.IsCompleted)
            .OrderByDescending(x => x.CompletedDate).ThenByDescending(x => x.ShoppingListItemId)
            .Select(ToResponse).ToList();

        return new ShoppingListResponse
        {
            Id = shoppingList.ShoppingListId,
            Name = shoppingList.Name,
            ItemCount = items.Count,
            CompletedCount = completedItems.Count,
            Items = items,
            CompletedItems = completedItems
        };
    }

    private static ShoppingListItemResponse ToResponse(ShoppingListItem item) => new()
    {
        Id = item.ShoppingListItemId,
        IngredientId = item.IngredientId,
        ShoppingCatalogItemId = item.ShoppingCatalogItemId,
        Name = item.Name,
        Quantity = item.Quantity,
        Unit = item.Unit,
        PackageType = item.PackageType,
        PackageSize = item.PackageSize,
        Notes = item.Notes,
        Category = item.Category,
        Origin = item.IngredientId != null ? "recipe" : "manual"
    };

    // Edits apply to a single existing row, never merge it or change its checked state.
    public async Task<(ShoppingListItemResponse? Item, string? Error)> UpdateItemAsync(
        int itemId, UpdateShoppingItemRequest request, CancellationToken ct = default)
    {
        var name = request.Name?.Trim();
        if (string.IsNullOrWhiteSpace(name) || name.Length > 150)
            return (null, "Enter an item name of at most 150 characters.");

        var item = await _db.ShoppingListItems
            .FirstOrDefaultAsync(x => x.ShoppingListItemId == itemId &&
                !x.ShoppingList.IsArchived && x.ShoppingList.Name == "Shopping", ct);
        if (item is null) return (null, null);

        var unit = NormalizeShoppingUnit(request.Unit);
        var category = string.IsNullOrWhiteSpace(request.Category) ? null : request.Category.Trim();
        var notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim();
        var packageType = string.IsNullOrWhiteSpace(request.PackageType) ? null : request.PackageType.Trim().ToLowerInvariant();
        if (unit?.Length > 50 || category?.Length > 100 || notes?.Length > 250)
            return (null, "Unit, category or notes are too long.");

        decimal? quantity, packageSize;
        try
        {
            quantity = NormalizeShoppingQuantity(request.Quantity, request.Unit);
            packageSize = NormalizeShoppingQuantity(request.PackageSize, request.Unit);
        }
        catch (OverflowException) { return (null, "Quantity or package size is too large."); }

        static bool ValidAmount(decimal? value) => value is null ||
            (value.Value > 0 && value.Value <= 99999999.99m && decimal.Round(value.Value, 2) == value.Value);
        if (!ValidAmount(quantity) || !ValidAmount(packageSize))
            return (null, "Enter a positive quantity with at most two decimal places after unit conversion.");

        if (packageType is not null || packageSize.HasValue)
        {
            // Recipe additions can create a partial package requirement. Preserve that
            // exact total; the shopping display rounds up the number of packages to buy.
            if (packageType is not ("can" or "bottle" or "bag" or "box" or "pack" or "jar" or "carton" or "tub") ||
                packageSize is null || quantity is null || unit is not ("g" or "ml"))
                return (null, "Choose a valid package type, size and weight or volume quantity.");
        }

        // If the product itself changes, do not retain links to the old catalog/ingredient.
        if (NormalizeCatalogName(item.Name) != NormalizeCatalogName(name))
        {
            var catalog = await GetOrCreateCatalogItemAsync(name, unit, category, notes);
            item.ShoppingCatalogItemId = catalog.ShoppingCatalogItemId;
            item.IngredientId = null;
        }

        item.Name = name;
        item.Quantity = quantity;
        item.Unit = unit;
        item.PackageType = packageType;
        item.PackageSize = packageSize;
        item.Category = category;
        item.Notes = notes;
        await _db.SaveChangesAsync(ct);
        return (ToResponse(item), null);
    }

    public async Task<List<ShoppingCatalogSuggestionResponse>> SearchCatalogAsync(string? query)
    {
        var search = NormalizeCatalogName(query);

        if (string.IsNullOrWhiteSpace(search))
        {
            return [];
        }

        return await _db.ShoppingCatalogItems
            .AsNoTracking()
            .Where(x => x.NormalizedName.Contains(search))
            .OrderByDescending(x => x.NormalizedName.StartsWith(search))
            .ThenByDescending(x => x.LastUsedDate)
            .ThenByDescending(x => x.UseCount)
            .ThenBy(x => x.Name)
            .Take(8)
            .Select(x => new ShoppingCatalogSuggestionResponse
            {
                Id = x.ShoppingCatalogItemId,
                Name = x.Name,
                Unit = x.DefaultUnit,
                Category = x.Category,
                Notes = x.DefaultNotes
            })
            .ToListAsync();
    }

    public async Task<AddManualShoppingItemResult> AddManualItemAsync(
        AddShoppingItemRequest request)
    {
        var name = request.Name?.Trim();

        if (string.IsNullOrWhiteSpace(name))
        {
            return AddManualShoppingItemResult.Invalid("Item name is required.");
        }

        if (request.Quantity.HasValue && request.Quantity.Value <= 0)
        {
            return AddManualShoppingItemResult.Invalid(
                "Quantity must be greater than zero.");
        }

        var unit = NormalizeShoppingUnit(request.Unit);
        if (name.Length > 150 || unit?.Length > 50 ||
            request.Category?.Trim().Length > 100 || request.Notes?.Trim().Length > 250)
        {
            return AddManualShoppingItemResult.Invalid(
                "Item name, unit, category or notes are too long.");
        }

        decimal? quantity, packageSize;
        try
        {
            quantity = NormalizeShoppingQuantity(request.Quantity, request.Unit);
            packageSize = NormalizeShoppingQuantity(request.PackageSize, request.Unit);
        }
        catch (OverflowException)
        {
            return AddManualShoppingItemResult.Invalid("Quantity or package size is too large.");
        }

        if (quantity > 99999999.99m)
        {
            return AddManualShoppingItemResult.Invalid("Quantity is too large.");
        }

        var packageType = string.IsNullOrWhiteSpace(request.PackageType) ? null : request.PackageType.Trim().ToLowerInvariant();

        if (packageType is not null || packageSize.HasValue)
        {
            if (packageType is not ("can" or "bottle" or "bag" or "box" or "pack" or "jar" or "carton" or "tub") ||
                packageSize is null or <= 0 or > 99999999.99m ||
                decimal.Round(packageSize.Value, 2) != packageSize.Value ||
                unit is not ("g" or "ml") ||
                quantity is null or <= 0 or > 99999999.99m ||
                decimal.Round(quantity.Value, 2) != quantity.Value ||
                quantity.Value % packageSize.Value != 0)
                return AddManualShoppingItemResult.Invalid("Enter a positive whole package count and valid package size in weight or volume.");
        }

        var shoppingList = await GetOrCreateShoppingListAsync();

        var category = string.IsNullOrWhiteSpace(request.Category)
            ? null
            : request.Category.Trim();

        var notes = string.IsNullOrWhiteSpace(request.Notes)
            ? null
            : request.Notes.Trim();

        ShoppingCatalogItem? catalogItem = null;

        if (request.ShoppingCatalogItemId.HasValue)
        {
            catalogItem = await _db.ShoppingCatalogItems
                .FirstOrDefaultAsync(x =>
                    x.ShoppingCatalogItemId ==
                    request.ShoppingCatalogItemId.Value);
        }

        if (catalogItem is null)
        {
            var normalizedName = NormalizeCatalogName(name);

            catalogItem = await _db.ShoppingCatalogItems
                .FirstOrDefaultAsync(x =>
                    x.NormalizedName == normalizedName);
        }

        if (catalogItem is null)
        {
            catalogItem = await GetOrCreateCatalogItemAsync(
                name,
                unit,
                category,
                notes);
        }

        name = catalogItem.Name;
        // "2 chicken" must not become "2 g" because chicken was last bought by weight.
        if (quantity is null || catalogItem.DefaultUnit is not ("g" or "ml" or "tbsp" or "tsp"))
        {
            unit ??= catalogItem.DefaultUnit;
        }

        category ??= catalogItem.Category;
        notes ??= catalogItem.DefaultNotes;

        var existing = await _db.ShoppingListItems
            .FirstOrDefaultAsync(x =>
                x.ShoppingListId == shoppingList.ShoppingListId &&
                !x.IsCompleted &&
                x.ShoppingCatalogItemId == catalogItem.ShoppingCatalogItemId &&
                x.Unit == unit &&
                x.PackageType == packageType &&
                x.PackageSize == packageSize);

        if (existing is not null)
        {
            if (quantity.HasValue)
            {
                existing.Quantity =
                    (existing.Quantity ?? 0) + quantity.Value;
            }

            if (string.IsNullOrWhiteSpace(existing.Notes) &&
                !string.IsNullOrWhiteSpace(notes))
            {
                existing.Notes = notes;
            }

            if (string.IsNullOrWhiteSpace(existing.Category) &&
                !string.IsNullOrWhiteSpace(category))
            {
                existing.Category = category;
            }

            UpdateCatalogUsage(
                catalogItem,
                unit,
                category,
                notes);

            await _db.SaveChangesAsync();

            return AddManualShoppingItemResult.Success(
                existing.ShoppingListItemId,
                existing.Name,
                true);
        }

        var shoppingItem = new ShoppingListItem
        {
            ShoppingListId = shoppingList.ShoppingListId,
            IngredientId = null,
            ShoppingCatalogItemId = catalogItem.ShoppingCatalogItemId,
            Name = catalogItem.Name,
            Quantity = quantity,
            Unit = unit,
            PackageType = packageType,
            PackageSize = packageSize,
            Notes = notes,
            Category = category,
            IsCompleted = false,
            CreatedDate = DateTime.UtcNow,
            CompletedDate = null
        };

        _db.ShoppingListItems.Add(shoppingItem);

        UpdateCatalogUsage(
            catalogItem,
            unit,
            category,
            notes);

        await _db.SaveChangesAsync();

        return AddManualShoppingItemResult.Success(
            shoppingItem.ShoppingListItemId,
            shoppingItem.Name,
            false);
    }

    public async Task<AddRecipeToShoppingResult> AddRecipeIngredientsAsync(
        int recipeId,
        AddRecipeToShoppingRequest request)
    {
        if (request.RecipeIngredientIds is null ||
            request.RecipeIngredientIds.Count == 0)
        {
            return AddRecipeToShoppingResult.InvalidSelection(
                "Select at least one ingredient.");
        }

        if (request.Servings is < 1 or > 100)
        {
            return AddRecipeToShoppingResult.InvalidSelection(
                "Servings must be between 1 and 100.");
        }

        var selectedIds = request.RecipeIngredientIds
            .Distinct()
            .ToHashSet();

        var recipe = await _db.Recipes
            .Include(r => r.RecipeIngredients)
            .ThenInclude(ri => ri.Ingredient)
            .FirstOrDefaultAsync(r =>
                r.RecipeId == recipeId &&
                !r.IsArchived);

        if (recipe is null)
        {
            return AddRecipeToShoppingResult.RecipeNotFound();
        }

        var selectedIngredients = recipe.RecipeIngredients
            .Where(ri =>
                selectedIds.Contains(ri.RecipeIngredientId))
            .OrderBy(ri => ri.SortOrder)
            .ToList();

        if (selectedIngredients.Count == 0)
        {
            return AddRecipeToShoppingResult.InvalidSelection(
                "No valid ingredients were selected.");
        }

        var shoppingList = await GetOrCreateShoppingListAsync();

        var existingItems = await _db.ShoppingListItems
            .Where(x =>
                x.ShoppingListId == shoppingList.ShoppingListId &&
                !x.IsCompleted)
            .ToListAsync();

        var baseServings = recipe.Servings is > 0 ? recipe.Servings.Value : 1;
        var ratio = (decimal)(request.Servings ?? baseServings) / baseServings;

        var added = 0;
        var merged = 0;

        foreach (var recipeIngredient in selectedIngredients)
        {
            var ingredient = recipeIngredient.Ingredient;

            if (ingredient is null)
            {
                continue;
            }

            var normalizedUnit =
                NormalizeShoppingUnit(recipeIngredient.Unit);

            var normalizedQuantity =
                NormalizeShoppingQuantity(
                    recipeIngredient.Quantity,
                    recipeIngredient.Unit);
            if (normalizedQuantity.HasValue)
            {
                normalizedQuantity = decimal.Round(normalizedQuantity.Value * ratio, 2);
            }

            var catalogItem = await GetOrCreateCatalogItemAsync(
                ingredient.Name,
                normalizedUnit,
                "Groceries",
                null);

            var compatible = existingItems.Where(x =>
                (x.ShoppingCatalogItemId == catalogItem.ShoppingCatalogItemId ||
                 x.IngredientId == ingredient.IngredientId) &&
                NormalizeShoppingUnit(x.Unit) == normalizedUnit).ToList();

            // Prefer a loose entry. Only reuse package metadata if there is one
            // unambiguous compatible shopping row; never guess between sizes.
            var existing = compatible.FirstOrDefault(x => x.PackageType == null)
                ?? (compatible.Count == 1 ? compatible[0] : null);

            if (existing is not null)
            {
                if (normalizedQuantity.HasValue)
                {
                    existing.Quantity =
                        (existing.Quantity ?? 0) +
                        normalizedQuantity.Value;
                }

                existing.ShoppingCatalogItemId ??=
                    catalogItem.ShoppingCatalogItemId;

                existing.Category ??= "Groceries";

                UpdateCatalogUsage(
                    catalogItem,
                    normalizedUnit,
                    "Groceries",
                    null);

                merged++;
                continue;
            }

            var shoppingItem = new ShoppingListItem
            {
                ShoppingListId = shoppingList.ShoppingListId,
                IngredientId = ingredient.IngredientId,
                ShoppingCatalogItemId =
                    catalogItem.ShoppingCatalogItemId,
                Name = ingredient.Name,
                Quantity = normalizedQuantity,
                Unit = normalizedUnit,
                Notes = null,
                Category = "Groceries",
                IsCompleted = false,
                CreatedDate = DateTime.UtcNow,
                CompletedDate = null
            };

            _db.ShoppingListItems.Add(shoppingItem);
            existingItems.Add(shoppingItem);

            UpdateCatalogUsage(
                catalogItem,
                normalizedUnit,
                "Groceries",
                null);

            added++;
        }

        await _db.SaveChangesAsync();

        return AddRecipeToShoppingResult.Success(
            recipe.RecipeId,
            recipe.Name,
            selectedIngredients.Count,
            added,
            merged);
    }

    public async Task<bool> CompleteItemAsync(int itemId)
    {
        var item = await _db.ShoppingListItems
            .FirstOrDefaultAsync(x =>
                x.ShoppingListItemId == itemId);

        if (item is null)
        {
            return false;
        }

        if (!item.IsCompleted)
        {
            item.IsCompleted = true;
            item.CompletedDate = DateTime.UtcNow;

            await _db.SaveChangesAsync();
        }

        return true;
    }

    public async Task<bool> UncompleteItemAsync(int itemId)
    {
        var item = await _db.ShoppingListItems
            .FirstOrDefaultAsync(x =>
                x.ShoppingListItemId == itemId);

        if (item is null)
        {
            return false;
        }

        item.IsCompleted = false;
        item.CompletedDate = null;

        await _db.SaveChangesAsync();

        return true;
    }

    public async Task<int> ClearCompletedAsync()
    {
        var shoppingList = await _db.ShoppingLists
            .FirstOrDefaultAsync(x =>
                !x.IsArchived &&
                x.Name == "Shopping");

        if (shoppingList is null)
        {
            return 0;
        }

        var completedItems = await _db.ShoppingListItems
            .Where(x =>
                x.ShoppingListId == shoppingList.ShoppingListId &&
                x.IsCompleted)
            .ToListAsync();

        if (completedItems.Count == 0)
        {
            return 0;
        }

        _db.ShoppingListItems.RemoveRange(completedItems);

        await _db.SaveChangesAsync();

        return completedItems.Count;
    }

    private async Task<ShoppingList> GetOrCreateShoppingListAsync()
    {
        var shoppingList = await _db.ShoppingLists
            .FirstOrDefaultAsync(x =>
                !x.IsArchived &&
                x.Name == "Shopping");

        if (shoppingList is not null)
        {
            return shoppingList;
        }

        shoppingList = new ShoppingList
        {
            Name = "Shopping",
            CreatedDate = DateTime.UtcNow,
            IsArchived = false
        };

        _db.ShoppingLists.Add(shoppingList);

        await _db.SaveChangesAsync();

        return shoppingList;
    }

    private async Task<ShoppingCatalogItem> GetOrCreateCatalogItemAsync(
        string name,
        string? unit,
        string? category,
        string? notes)
    {
        var normalizedName = NormalizeCatalogName(name);

        var trackedItem = _db.ShoppingCatalogItems.Local
            .FirstOrDefault(x =>
                x.NormalizedName == normalizedName);

        if (trackedItem is not null)
        {
            return trackedItem;
        }

        var existingItem = await _db.ShoppingCatalogItems
            .FirstOrDefaultAsync(x =>
                x.NormalizedName == normalizedName);

        if (existingItem is not null)
        {
            return existingItem;
        }

        var catalogItem = new ShoppingCatalogItem
        {
            Name = name.Trim(),
            NormalizedName = normalizedName,
            DefaultUnit = unit,
            Category = category,
            DefaultNotes = notes,
            UseCount = 0,
            LastUsedDate = null,
            CreatedDate = DateTime.UtcNow
        };

        _db.ShoppingCatalogItems.Add(catalogItem);

        try
        {
            await _db.SaveChangesAsync();
            return catalogItem;
        }
        catch (DbUpdateException)
        {
            /*
             * Two household members could theoretically add the
             * same brand-new item at almost the same moment.
             * The unique NormalizedName index prevents duplicates.
             */
            _db.Entry(catalogItem).State = EntityState.Detached;

            var concurrentItem = await _db.ShoppingCatalogItems
                .FirstOrDefaultAsync(x =>
                    x.NormalizedName == normalizedName);

            if (concurrentItem is not null)
            {
                return concurrentItem;
            }

            throw;
        }
    }

    private static void UpdateCatalogUsage(
        ShoppingCatalogItem catalogItem,
        string? unit,
        string? category,
        string? notes)
    {
        catalogItem.UseCount++;
        catalogItem.LastUsedDate = DateTime.UtcNow;

        if (!string.IsNullOrWhiteSpace(unit))
        {
            catalogItem.DefaultUnit = unit;
        }

        if (!string.IsNullOrWhiteSpace(category))
        {
            catalogItem.Category = category;
        }

        if (!string.IsNullOrWhiteSpace(notes))
        {
            catalogItem.DefaultNotes = notes;
        }
    }

    private static string NormalizeCatalogName(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return string.Empty;
        }

        return string.Join(
            " ",
            value
                .Trim()
                .ToLowerInvariant()
                .Split(
                    ' ',
                    StringSplitOptions.RemoveEmptyEntries));
    }

    private static string? NormalizeShoppingUnit(string? unit)
    {
        if (string.IsNullOrWhiteSpace(unit))
        {
            return null;
        }

        var normalized = unit.Trim().ToLowerInvariant();

        return normalized switch
        {
            "gram" or "grams" or "g" => "g",
            "kilogram" or "kilograms" or "kg" => "g",

            "millilitre" or
            "millilitres" or
            "milliliter" or
            "milliliters" or
            "ml" => "ml",

            "litre" or
            "litres" or
            "liter" or
            "liters" or
            "l" => "ml",

            "each" => "each",

            "clove" or
            "cloves" => "cloves",

            "tablespoon" or
            "tablespoons" or
            "tbsp" => "tbsp",

            "teaspoon" or
            "teaspoons" or
            "tsp" => "tsp",

            _ => normalized
        };
    }

    private static decimal? NormalizeShoppingQuantity(
        decimal? quantity,
        string? originalUnit)
    {
        if (!quantity.HasValue)
        {
            return null;
        }

        if (string.IsNullOrWhiteSpace(originalUnit))
        {
            return quantity;
        }

        var unit = originalUnit.Trim().ToLowerInvariant();

        return unit switch
        {
            "kg" or
            "kilogram" or
            "kilograms" =>
                quantity.Value * 1000,

            "l" or
            "litre" or
            "litres" or
            "liter" or
            "liters" =>
                quantity.Value * 1000,

            _ => quantity.Value
        };
    }
}

public sealed class AddRecipeToShoppingResult
{
    public bool IsSuccess { get; init; }
    public bool IsRecipeNotFound { get; init; }
    public bool IsInvalidSelection { get; init; }
    public string? Message { get; init; }
    public int? RecipeId { get; init; }
    public string? RecipeName { get; init; }
    public int Selected { get; init; }
    public int Added { get; init; }
    public int Merged { get; init; }

    public static AddRecipeToShoppingResult Success(
        int recipeId,
        string recipeName,
        int selected,
        int added,
        int merged)
    {
        return new AddRecipeToShoppingResult
        {
            IsSuccess = true,
            RecipeId = recipeId,
            RecipeName = recipeName,
            Selected = selected,
            Added = added,
            Merged = merged
        };
    }

    public static AddRecipeToShoppingResult RecipeNotFound()
    {
        return new AddRecipeToShoppingResult
        {
            IsRecipeNotFound = true,
            Message = "Recipe not found."
        };
    }

    public static AddRecipeToShoppingResult InvalidSelection(
        string message)
    {
        return new AddRecipeToShoppingResult
        {
            IsInvalidSelection = true,
            Message = message
        };
    }
}

public sealed class AddManualShoppingItemResult
{
    public bool IsSuccess { get; init; }
    public bool IsInvalid { get; init; }
    public string? Message { get; init; }
    public int? ItemId { get; init; }
    public string? Name { get; init; }
    public bool Merged { get; init; }

    public static AddManualShoppingItemResult Success(
        int itemId,
        string name,
        bool merged)
    {
        return new AddManualShoppingItemResult
        {
            IsSuccess = true,
            ItemId = itemId,
            Name = name,
            Merged = merged
        };
    }

    public static AddManualShoppingItemResult Invalid(
        string message)
    {
        return new AddManualShoppingItemResult
        {
            IsInvalid = true,
            Message = message
        };
    }
}