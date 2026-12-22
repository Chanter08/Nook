using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.DTOs;
using Nook.Api.DTOs.Pantry;
using Nook.Api.Services;

namespace Nook.Api.Tests;

// These inputs previously reached SQL Server and came back as an unexplained HTTP 500.
public class InputValidationTests
{
    private static async Task<NookDbContext> OpenDb(SqliteConnection connection)
    {
        await connection.OpenAsync();
        var db = new NookDbContext(new DbContextOptionsBuilder<NookDbContext>().UseSqlite(connection).Options);
        await db.Database.EnsureCreatedAsync();
        return db;
    }

    [Fact]
    public async Task ShoppingItem_RejectsTextAndAmountsTheDatabaseCannotStore()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await using var db = await OpenDb(connection);
        var service = new ShoppingService(db);
        AddShoppingItemRequest[] invalid =
        [
            new() { Name = new string('a', 151) },
            new() { Name = "Milk", Unit = new string('u', 51) },
            new() { Name = "Milk", Category = new string('c', 101) },
            new() { Name = "Milk", Notes = new string('n', 251) },
            new() { Name = "Milk", Quantity = 100_000_000m },
            new() { Name = "Milk", Quantity = 100_000m, Unit = "kg" },
            new() { Name = "Milk", Quantity = decimal.MaxValue, Unit = "kg" }
        ];

        foreach (var request in invalid)
            Assert.True((await service.AddManualItemAsync(request)).IsInvalid);

        Assert.Empty((await service.GetShoppingListAsync()).Items);
    }

    [Fact]
    public async Task PantryItem_RejectsTextAndAmountsTheDatabaseCannotStore()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await using var db = await OpenDb(connection);
        var service = new PantryService(db);
        UpsertPantryItemRequest[] invalid =
        [
            new() { Name = new string('a', 151) },
            new() { Name = "Rice", Unit = new string('u', 51) },
            new() { Name = "Rice", Category = new string('c', 101) },
            new() { Name = "Rice", Notes = new string('n', 251) },
            new() { Name = "Rice", Quantity = 100_000m, Unit = "kg" },
            new() { Name = "Rice", Quantity = decimal.MaxValue, Unit = "kg" },
            new() { Name = "Rice", LowStockThreshold = 100_000m, Unit = "kg" }
        ];

        foreach (var request in invalid)
            await Assert.ThrowsAsync<PantryValidationException>(() => service.AddItemAsync(request));

        Assert.Empty((await service.GetPantryAsync()).Items);
    }

    [Fact]
    public async Task Pantry_FlagsExpiredStockSeparatelyFromExpiringSoon()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await using var db = await OpenDb(connection);
        var service = new PantryService(db);
        var today = RecurringExpenseService.Today;
        await service.AddItemAsync(new() { Name = "Old milk", Quantity = 1, ExpiryDate = today.AddDays(-1) });
        await service.AddItemAsync(new() { Name = "Used up", Quantity = 0, ExpiryDate = today.AddDays(-1) });
        await service.AddItemAsync(new() { Name = "Fresh milk", Quantity = 1, ExpiryDate = today });

        var pantry = await service.GetPantryAsync();
        Assert.Equal(1, pantry.ExpiredCount);
        Assert.Equal(1, pantry.ExpiringSoonCount);
        Assert.True(pantry.Items.Single(i => i.Name == "Old milk").IsExpired);
        Assert.False(pantry.Items.Single(i => i.Name == "Old milk").IsExpiringSoon);
    }

    [Fact]
    public async Task ReceiptImport_ShortensLongReceiptTextInsteadOfFailing()
    {
        using var connection = new SqliteConnection("Data Source=:memory:");
        await using var db = await OpenDb(connection);
        var service = new PantryService(db);

        await service.ImportReceiptAsync(new ImportReceiptRequest
        {
            Items = [new ImportReceiptItemRequest { Name = "Rice", Quantity = 1, Unit = "kg", Notes = "Receipt: " + new string('x', 400) }]
        });

        var item = Assert.Single((await service.GetPantryAsync()).Items);
        Assert.Equal(1000m, item.Quantity);
        Assert.Equal(250, item.Notes!.Length);
    }
}
