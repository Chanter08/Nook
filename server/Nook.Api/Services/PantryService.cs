using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.DTOs.Pantry;
using Nook.Api.Models;

namespace Nook.Api.Services;

public class PantryService
{
    private static readonly HashSet<string> StorageLocations =
    [
        "Pantry",
        "Fridge",
        "Freezer",
        "Cleaning",
        "Bathroom",
        "Pet",
        "Medicine",
        "Other"
    ];

    private readonly NookDbContext _db;

    public PantryService(NookDbContext db)
    {
        _db = db;
    }

    public async Task<PantryResponse> GetPantryAsync()
    {
        var entities = await _db.PantryItems
            .AsNoTracking()
            .OrderBy(x => x.StorageLocation)
            .ThenBy(x => x.Name)
            .ToListAsync();

        var items = entities
            .Select(ToResponse)
            .ToList();

        return new PantryResponse
        {
            ItemCount = items.Count,
            LowStockCount = items.Count(x => x.IsLowStock),
            ExpiringSoonCount = items.Count(x => x.IsExpiringSoon),
            ExpiredCount = items.Count(x => x.IsExpired),
            Items = items
        };
    }

    public async Task<PantryItemResponse> AddItemAsync(
        UpsertPantryItemRequest request)
    {
        var result = await AddItemCoreAsync(
            request,
            source: "manual",
            purchaseDate: null);

        return result.Item;
    }

    public async Task<PantryItemResponse?> UpdateItemAsync(
        int itemId,
        UpsertPantryItemRequest request)
    {
        Validate(request);

        var entity = await _db.PantryItems
            .FirstOrDefaultAsync(x => x.PantryItemId == itemId);

        if (entity is null)
        {
            return null;
        }

        var name = request.Name.Trim();
        var unit = NormalizeUnit(request.Unit);
        var packageType = Clean(request.PackageType)?.ToLowerInvariant();
        var packageSize = NormalizeQuantity(request.PackageSize, request.Unit);
        var quantity = NormalizeQuantity(request.Quantity, request.Unit);
        var threshold =
            NormalizeQuantity(request.LowStockThreshold, request.Unit);
        var storageLocation = NormalizeStorageLocation(
            request.StorageLocation);

        var catalogItem = await ResolveCatalogItemAsync(
            request.ShoppingCatalogItemId,
            name,
            unit,
            request.Category,
            request.Notes);

        entity.ShoppingCatalogItemId = catalogItem.ShoppingCatalogItemId;
        entity.Name = catalogItem.Name;
        entity.NormalizedName = NormalizeName(catalogItem.Name);
        entity.Quantity = quantity;
        entity.Unit = unit;
        entity.PackageType = packageType;
        entity.PackageSize = packageSize;
        entity.Category = Clean(request.Category) ?? catalogItem.Category;
        entity.StorageLocation = storageLocation;
        entity.ExpiryDate = request.ExpiryDate;
        entity.LowStockThreshold = threshold;
        entity.Notes = Clean(request.Notes);
        entity.UpdatedDate = DateTime.UtcNow;

        await _db.SaveChangesAsync();

        return ToResponse(entity);
    }

    public async Task<bool> DeleteItemAsync(int itemId)
    {
        var entity = await _db.PantryItems
            .FirstOrDefaultAsync(x => x.PantryItemId == itemId);

        if (entity is null)
        {
            return false;
        }

        _db.PantryItems.Remove(entity);
        await _db.SaveChangesAsync();

        return true;
    }

    public async Task<ImportReceiptResult> ImportReceiptAsync(
        ImportReceiptRequest request)
    {
        if (request.Items is null || (request.Items.Count == 0 && request.Expense is null))
            throw new PantryValidationException("Select pantry items or record an expense.");
        if (request.Items.Count > 500 || request.Items.Any(x=>x is null))
            throw new PantryValidationException("Invalid receipt item selection.");

        var hash = request.ReceiptHash?.Trim().ToUpperInvariant();
        if (hash is not null && (hash.Length != 64 || !hash.All(Uri.IsHexDigit)))
            throw new PantryValidationException("Invalid receipt reference. Scan the receipt again.");
        if (request.Expense is not null && hash is null)
            throw new PantryValidationException("Scan the receipt again before recording an expense.");
        var expense = request.Expense is null ? null : BuildReceiptExpense(request.Expense, request.PurchaseDate);

        await using var tx = await _db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
        ReceiptImportRecord? record = null;
        if (hash is not null)
        {
            record = await _db.ReceiptImports.SingleOrDefaultAsync(x=>x.ReceiptHash==hash);
            if (record is not null)
            {
                if (request.Items.Count > 0 && record.PantryImported)
                    throw new PantryValidationException("This receipt photo has already been imported into the pantry. Turn off pantry import to record only an expense, if needed.");
                if (expense is not null && record.ExpenseRecorded)
                    throw new PantryValidationException("An expense has already been recorded for this receipt photo. Edit it in Finances rather than importing it again.");
            }
            else
            {
                record = new ReceiptImportRecord { ReceiptHash = hash };
                _db.ReceiptImports.Add(record);
            }
        }

        var imported = 0;
        var merged = 0;
        var importedCatalogIds = new HashSet<int>();
        var importedNames = new HashSet<string>();

        foreach (var item in request.Items)
        {
            var upsert = new UpsertPantryItemRequest
            {
                Name = item.Name,
                Quantity = item.Quantity,
                Unit = item.Unit,
                Category = item.Category,
                StorageLocation = item.StorageLocation,
                // Raw receipt text is only a hint; never lose an import over its length.
                Notes = item.Notes?.Length > 250 ? item.Notes[..250] : item.Notes,
                ExpiryDate = null,
                LowStockThreshold = null
            };

            var result = await AddItemCoreAsync(
                upsert,
                source: "receipt",
                purchaseDate: request.PurchaseDate);

            if (result.Merged)
            {
                merged++;
            }
            else
            {
                imported++;
            }

            if (result.Item.ShoppingCatalogItemId.HasValue)
            {
                importedCatalogIds.Add(
                    result.Item.ShoppingCatalogItemId.Value);
            }

            importedNames.Add(NormalizeName(result.Item.Name));
        }

        var completed = await CompletePurchasedShoppingItemsAsync(
            importedCatalogIds,
            importedNames);

        if (expense is not null) _db.HouseholdExpenses.Add(expense);
        if (record is not null)
        {
            if (request.Items.Count > 0) record.PantryImported = true;
            if (expense is not null) record.ExpenseRecorded = true;
        }
        await _db.SaveChangesAsync();
        await tx.CommitAsync();

        return new ImportReceiptResult
        {
            Imported = imported,
            Merged = merged,
            ShoppingItemsCompleted = completed,
            ExpenseId = expense?.Id,
            ExpenseAmount = expense?.Amount,
            ExpenseDate = expense?.ExpenseDate
        };
    }

    public static HouseholdExpense BuildReceiptExpense(ReceiptExpenseInput input, DateOnly? date)
    {
        if (string.IsNullOrWhiteSpace(input.Description) || input.Description.Trim().Length > 200 ||
            string.IsNullOrWhiteSpace(input.Category) || input.Category.Trim().Length > 80 ||
            !string.Equals(input.Currency,"EUR",StringComparison.OrdinalIgnoreCase) ||
            input.Amount < 0 || input.Amount > 9999999999.99m || decimal.Round(input.Amount,2) != input.Amount ||
            date is null || date.Value.Year < 1900 || date.Value > RecurringExpenseService.Today)
            throw new PantryValidationException("Confirm the receipt description, category, purchase date and total paid in EUR.");

        return new HouseholdExpense
        {
            Description = input.Description.Trim(), Category = input.Category.Trim(),
            Amount = input.Amount, ExpenseDate = date.Value, PaidDate = date.Value,
            Notes = "Recorded from a reviewed shopping receipt."
        };
    }

    private async Task<(PantryItemResponse Item, bool Merged)> AddItemCoreAsync(
        UpsertPantryItemRequest request,
        string source,
        DateOnly? purchaseDate)
    {
        Validate(request);

        var name = request.Name.Trim();
        var unit = NormalizeUnit(request.Unit);
        var packageType = Clean(request.PackageType)?.ToLowerInvariant();
        var packageSize = NormalizeQuantity(request.PackageSize, request.Unit);
        var quantity = NormalizeQuantity(request.Quantity, request.Unit);
        var threshold =
            NormalizeQuantity(request.LowStockThreshold, request.Unit);
        var category = Clean(request.Category);
        var notes = Clean(request.Notes);
        var storageLocation = NormalizeStorageLocation(
            request.StorageLocation);

        var catalogItem = await ResolveCatalogItemAsync(
            request.ShoppingCatalogItemId,
            name,
            unit,
            category,
            notes);

        var normalizedName = NormalizeName(catalogItem.Name);

        var existing = await _db.PantryItems
            .FirstOrDefaultAsync(x =>
                x.NormalizedName == normalizedName &&
                x.Unit == unit &&
                x.PackageType == packageType &&
                x.PackageSize == packageSize &&
                x.StorageLocation == storageLocation &&
                x.ExpiryDate == request.ExpiryDate);

        if (existing is not null)
        {
            if (quantity.HasValue)
            {
                existing.Quantity =
                    (existing.Quantity ?? 0) + quantity.Value;
            }

            existing.Category ??= category ?? catalogItem.Category;
            existing.Notes ??= notes;
            existing.LowStockThreshold ??= threshold;
            if (purchaseDate.HasValue)
            {
                existing.LastPurchasedDate = purchaseDate;
            }

            existing.Source = source == "receipt"
                ? "receipt"
                : existing.Source;
            existing.UpdatedDate = DateTime.UtcNow;

            await _db.SaveChangesAsync();

            return (ToResponse(existing), true);
        }

        var now = DateTime.UtcNow;

        var entity = new PantryItem
        {
            ShoppingCatalogItemId = catalogItem.ShoppingCatalogItemId,
            Name = catalogItem.Name,
            NormalizedName = normalizedName,
            Quantity = quantity,
            Unit = unit,
            PackageType = packageType,
            PackageSize = packageSize,
            Category = category ?? catalogItem.Category,
            StorageLocation = storageLocation,
            ExpiryDate = request.ExpiryDate,
            LowStockThreshold = threshold,
            Notes = notes,
            Source = source,
            LastPurchasedDate = purchaseDate,
            CreatedDate = now,
            UpdatedDate = now
        };

        _db.PantryItems.Add(entity);
        await _db.SaveChangesAsync();

        return (ToResponse(entity), false);
    }

    private async Task<int> CompletePurchasedShoppingItemsAsync(
        HashSet<int> catalogIds,
        HashSet<string> normalizedNames)
    {
        if (catalogIds.Count == 0 && normalizedNames.Count == 0)
        {
            return 0;
        }

        var activeItems = await _db.ShoppingListItems
            .Where(x => !x.IsCompleted)
            .ToListAsync();

        var matches = activeItems
            .Where(x =>
                (x.ShoppingCatalogItemId.HasValue &&
                 catalogIds.Contains(x.ShoppingCatalogItemId.Value)) ||
                normalizedNames.Contains(NormalizeName(x.Name)))
            .ToList();

        if (matches.Count == 0)
        {
            return 0;
        }

        var now = DateTime.UtcNow;

        foreach (var item in matches)
        {
            item.IsCompleted = true;
            item.CompletedDate = now;
        }

        await _db.SaveChangesAsync();

        return matches.Count;
    }

    private async Task<ShoppingCatalogItem> ResolveCatalogItemAsync(
        int? requestedId,
        string name,
        string? unit,
        string? category,
        string? notes)
    {
        ShoppingCatalogItem? catalogItem = null;
        var normalizedName = NormalizeName(name);

        if (requestedId.HasValue)
        {
            var requestedItem = await _db.ShoppingCatalogItems
                .FirstOrDefaultAsync(x =>
                    x.ShoppingCatalogItemId == requestedId.Value);

            if (requestedItem?.NormalizedName == normalizedName)
            {
                catalogItem = requestedItem;
            }
        }

        catalogItem ??= _db.ShoppingCatalogItems.Local
            .FirstOrDefault(x => x.NormalizedName == normalizedName);

        catalogItem ??= await _db.ShoppingCatalogItems
            .FirstOrDefaultAsync(x => x.NormalizedName == normalizedName);

        if (catalogItem is not null)
        {
            return catalogItem;
        }

        catalogItem = new ShoppingCatalogItem
        {
            Name = name,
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

    private static PantryItemResponse ToResponse(PantryItem entity)
    {
        var today = RecurringExpenseService.Today;
        var soon = today.AddDays(7);

        return new PantryItemResponse
        {
            Id = entity.PantryItemId,
            ShoppingCatalogItemId = entity.ShoppingCatalogItemId,
            Name = entity.Name,
            Quantity = entity.Quantity,
            Unit = entity.Unit,
            PackageType = entity.PackageType,
            PackageSize = entity.PackageSize,
            Category = entity.Category,
            StorageLocation = entity.StorageLocation,
            ExpiryDate = entity.ExpiryDate,
            LowStockThreshold = entity.LowStockThreshold,
            Notes = entity.Notes,
            Source = entity.Source,
            LastPurchasedDate = entity.LastPurchasedDate,
            IsLowStock =
                entity.Quantity.HasValue &&
                entity.LowStockThreshold.HasValue &&
                entity.Quantity.Value <= entity.LowStockThreshold.Value,
            IsExpiringSoon =
                entity.ExpiryDate.HasValue &&
                entity.ExpiryDate.Value >= today &&
                entity.ExpiryDate.Value <= soon,
            // An empty row has nothing left to throw away.
            IsExpired = entity.ExpiryDate < today && (entity.Quantity is null || entity.Quantity > 0)
        };
    }

    private static void Validate(UpsertPantryItemRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
        {
            throw new PantryValidationException("Item name is required.");
        }

        if (request.Name.Trim().Length > 150 ||
            NormalizeUnit(request.Unit)?.Length > 50 ||
            Clean(request.Category)?.Length > 100 ||
            Clean(request.Notes)?.Length > 250)
        {
            throw new PantryValidationException(
                "Item name, unit, category or notes are too long.");
        }

        if (request.Quantity.HasValue && request.Quantity.Value < 0)
        {
            throw new PantryValidationException(
                "Quantity cannot be negative.");
        }

        // Check the raw values first so converting kg or l cannot overflow.
        const decimal maxAmount = 99999999.99m;
        if (request.Quantity > maxAmount || request.PackageSize > maxAmount ||
            request.LowStockThreshold > maxAmount ||
            NormalizeQuantity(request.Quantity, request.Unit) > maxAmount ||
            NormalizeQuantity(request.LowStockThreshold, request.Unit) > maxAmount)
        {
            throw new PantryValidationException(
                "Quantity, package size or low-stock threshold is too large.");
        }

        var packageType = Clean(request.PackageType)?.ToLowerInvariant();
        var packageSize = NormalizeQuantity(request.PackageSize, request.Unit);
        if (packageType is not null || packageSize.HasValue)
        {
            if (packageType is not ("can" or "bottle" or "bag" or "box" or "pack" or "jar" or "carton" or "tub") ||
                packageSize is null or <= 0 or > 99999999.99m ||
                decimal.Round(packageSize.Value, 2) != packageSize.Value ||
                NormalizeUnit(request.Unit) is not ("g" or "ml") ||
                request.Quantity is null)
                throw new PantryValidationException("Choose a package type, positive size and tracked weight or volume.");

            var total = NormalizeQuantity(request.Quantity, request.Unit)!.Value;
            if (total > 99999999.99m || decimal.Round(total, 2) != total)
                throw new PantryValidationException("Total stock must fit within two decimal places in grams or millilitres.");
        }

        if (request.LowStockThreshold.HasValue &&
            request.LowStockThreshold.Value < 0)
        {
            throw new PantryValidationException(
                "Low-stock threshold cannot be negative.");
        }

        if (!StorageLocations.Contains(
                NormalizeStorageLocation(request.StorageLocation)))
        {
            throw new PantryValidationException(
                "Choose a valid storage location.");
        }
    }

    private static string NormalizeStorageLocation(string? location)
    {
        if (string.IsNullOrWhiteSpace(location))
        {
            return "Pantry";
        }

        var trimmed = location.Trim();

        return StorageLocations.FirstOrDefault(x =>
                   x.Equals(trimmed, StringComparison.OrdinalIgnoreCase))
               ?? "Other";
    }

    private static string NormalizeName(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return string.Empty;
        }

        return string.Join(
            " ",
            value.Trim()
                .ToLowerInvariant()
                .Split(' ', StringSplitOptions.RemoveEmptyEntries));
    }

    private static string? NormalizeUnit(string? unit)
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
            "millilitre" or "millilitres" or
            "milliliter" or "milliliters" or "ml" => "ml",
            "litre" or "litres" or "liter" or "liters" or "l" => "ml",
            "each" => "each",
            _ => normalized
        };
    }

    private static decimal? NormalizeQuantity(
        decimal? quantity,
        string? originalUnit)
    {
        if (!quantity.HasValue || string.IsNullOrWhiteSpace(originalUnit))
        {
            return quantity;
        }

        return originalUnit.Trim().ToLowerInvariant() switch
        {
            "kg" or "kilogram" or "kilograms" => quantity.Value * 1000,
            "l" or "litre" or "litres" or "liter" or "liters" =>
                quantity.Value * 1000,
            _ => quantity.Value
        };
    }

    private static string? Clean(string? value)
    {
        return string.IsNullOrWhiteSpace(value)
            ? null
            : value.Trim();
    }
}

public class PantryValidationException : Exception
{
    public PantryValidationException(string message) : base(message) { }
}
