using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.DTOs.Pantry;
using Nook.Api.Services;

namespace Nook.Api.Tests;

public class ReceiptImportTests
{
    private static readonly string Hash = new('A',64);
    private static readonly DateOnly Date = new(2026,1,1);
    private static ReceiptExpenseInput Expense => new("Supermarket","Groceries",33.98m,"EUR");
    private static ImportReceiptItemRequest Item => new() {Name="Rice",Quantity=500,Unit="g",Category="Groceries"};

    private static async Task<NookDbContext> OpenDb(SqliteConnection connection)
    {
        await connection.OpenAsync();
        var db = new NookDbContext(new DbContextOptionsBuilder<NookDbContext>().UseSqlite(connection).Options);
        await db.Database.EnsureCreatedAsync();
        return db;
    }

    [Fact]
    public async Task RecordsFullReceiptAsPaidExpenseAndDoesNotDuplicateStockOrExpense()
    {
        await using var connection = new SqliteConnection("Data Source=:memory:");
        await using var db = await OpenDb(connection);
        var service = new PantryService(db);
        var request = new ImportReceiptRequest {ReceiptHash=Hash,PurchaseDate=Date,Expense=Expense,Items=[Item]};
        var result = await service.ImportReceiptAsync(request);
        // Read using a fresh context, matching the ledger\u0027s no-tracking read.
        await using var ledger = new NookDbContext(new DbContextOptionsBuilder<NookDbContext>().UseSqlite(connection).Options);
        var expense = await ledger.HouseholdExpenses.AsNoTracking().SingleAsync();
        Assert.Equal(33.98m,expense.Amount);
        Assert.Equal(Date,expense.ExpenseDate);
        Assert.Equal(Date,expense.PaidDate);
        Assert.Equal(expense.Id,result.ExpenseId);
        Assert.Equal(Date,result.ExpenseDate);
        Assert.Equal(1,result.Imported);
        Assert.Equal(500m,(await db.PantryItems.SingleAsync()).Quantity);
        await Assert.ThrowsAsync<PantryValidationException>(()=>service.ImportReceiptAsync(request));
        Assert.Equal(1,await db.HouseholdExpenses.CountAsync());
        Assert.Equal(500m,(await db.PantryItems.SingleAsync()).Quantity);
    }

    [Fact]
    public async Task ExpenseOnlyRecoveryDoesNotAddStockAgain()
    {
        await using var connection = new SqliteConnection("Data Source=:memory:");
        await using var db = await OpenDb(connection);
        var service = new PantryService(db);
        await service.ImportReceiptAsync(new(){ReceiptHash=Hash,PurchaseDate=Date,Items=[Item]});
        var result = await service.ImportReceiptAsync(new(){ReceiptHash=Hash,PurchaseDate=Date,Expense=Expense,Items=[]});
        Assert.Equal(0,result.Imported+result.Merged);
        Assert.NotNull(result.ExpenseId);
        Assert.Equal(500m,(await db.PantryItems.SingleAsync()).Quantity);
        Assert.Equal(1,await db.HouseholdExpenses.CountAsync());
        await Assert.ThrowsAsync<PantryValidationException>(()=>service.ImportReceiptAsync(new(){ReceiptHash=Hash,PurchaseDate=Date,Expense=Expense,Items=[]}));
    }

    [Fact]
    public async Task InvalidLaterItemRollsBackEarlierStockAndExpense()
    {
        await using var connection = new SqliteConnection("Data Source=:memory:");
        await using var db = await OpenDb(connection);
        var service = new PantryService(db);
        await Assert.ThrowsAsync<PantryValidationException>(()=>service.ImportReceiptAsync(new(){
            ReceiptHash=Hash,PurchaseDate=Date,Expense=Expense,Items=[Item,new(){Name=""}]}));
        db.ChangeTracker.Clear();
        Assert.Empty(await db.PantryItems.ToListAsync());
        Assert.Empty(await db.HouseholdExpenses.ToListAsync());
        Assert.Empty(await db.ReceiptImports.ToListAsync());
    }

    [Fact]
    public void RejectsUnconfirmedCurrencyAndInvalidTotals()
    {
        Assert.Throws<PantryValidationException>(()=>PantryService.BuildReceiptExpense(Expense with {Currency="USD"},Date));
        Assert.Throws<PantryValidationException>(()=>PantryService.BuildReceiptExpense(Expense with {Amount=-1},Date));
        Assert.Throws<PantryValidationException>(()=>PantryService.BuildReceiptExpense(Expense with {Amount=1.001m},Date));
        Assert.Throws<PantryValidationException>(()=>PantryService.BuildReceiptExpense(Expense,null));
    }
}
