using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.Models;
using Nook.Api.Services;

namespace Nook.Api.Endpoints;

public static class HouseholdEndpoints
{
    private static readonly string[] UtilityTypes = ["Electricity", "Water"];
    public static IEndpointRouteBuilder MapHouseholdEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/household");
        g.MapGet("/maintenance", async (NookDbContext db, CancellationToken ct) =>
            await db.MaintenanceTasks.AsNoTracking().OrderBy(x => x.DueDate).ThenBy(x => x.Title).ToListAsync(ct));
        g.MapPost("/maintenance", SaveMaintenance);
        g.MapPut("/maintenance/{id:int}", UpdateMaintenance);
        g.MapPost("/maintenance/{id:int}/complete", CompleteMaintenance);
        g.MapGet("/maintenance/{id:int}/history", async (int id, NookDbContext db, CancellationToken ct) =>
            await db.MaintenanceLogs.AsNoTracking().Where(x => x.MaintenanceTaskId == id)
                .OrderByDescending(x => x.CompletedDate).ThenByDescending(x => x.Id).ToListAsync(ct));
        g.MapDelete("/maintenance/{id:int}", DeleteMaintenance);

        g.MapGet("/expenses", async (NookDbContext db, RecurringExpenseService recurring, HttpContext context, CancellationToken ct) =>
        {
            context.Response.Headers.CacheControl = "no-store";
            await recurring.GenerateAsync(ct);
            return await db.HouseholdExpenses.AsNoTracking().OrderByDescending(x => x.ExpenseDate).ThenByDescending(x => x.Id).ToListAsync(ct);
        });
        g.MapGet("/recurring-expenses", async (NookDbContext db, CancellationToken ct) =>
            await db.RecurringExpenses.AsNoTracking().OrderBy(x => x.Description).ToListAsync(ct));
        g.MapPost("/recurring-expenses", SaveRecurring);
        g.MapPut("/recurring-expenses/{id:int}", UpdateRecurring);
        g.MapPost("/expenses", SaveExpense);
        g.MapPut("/expenses/{id:int}", UpdateExpense);
        g.MapDelete("/expenses/{id:int}", DeleteExpense);

        g.MapGet("/readings", async (NookDbContext db, CancellationToken ct) =>
            await db.UtilityReadings.AsNoTracking().OrderByDescending(x => x.ReadingDate).ThenByDescending(x => x.Id).ToListAsync(ct));
        g.MapPost("/readings", SaveReading);
        g.MapPut("/readings/{id:int}", UpdateReading);
        g.MapDelete("/readings/{id:int}", DeleteReading);
        return app;
    }

    private static bool Text(string? s, int max) => !string.IsNullOrWhiteSpace(s) && s.Trim().Length <= max;
    private static bool Optional(string? s, int max) => s is null || s.Trim().Length <= max;
    private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
    private static bool ValidDate(DateOnly d) => d.Year >= 1900 && d.Year <= 2100;
    private static bool ValidDate(DateOnly? d) => d is null || ValidDate(d.Value);
    private static IResult Invalid(string message) => Results.BadRequest(new { message });

    public sealed record MaintenanceInput(string Title, string Asset, string? ModelNumber, DateOnly? WarrantyUntil,
        string? ManualUrl, string? Notes, DateOnly? DueDate, int? IntervalDays);
    public sealed record CompletionInput(DateOnly CompletedDate, string? Notes);
    public sealed record ExpenseInput(string Description, string Category, decimal Amount, DateOnly ExpenseDate,
        DateOnly? DueDate, DateOnly? PaidDate, string? Notes);
    public sealed record ReadingInput(string UtilityType, string MeterName, decimal Reading, DateOnly ReadingDate, string? Notes);

    private static bool Valid(MaintenanceInput x) =>
        Text(x.Title, 150) && Text(x.Asset, 150) && Optional(x.ModelNumber, 150) &&
        Optional(x.Notes, 1000) && Optional(x.ManualUrl, 1000) &&
        (Clean(x.ManualUrl) is null || Uri.TryCreate(x.ManualUrl, UriKind.Absolute, out var u) &&
            (u.Scheme == "https" || u.Scheme == "http")) &&
        ValidDate(x.DueDate) && ValidDate(x.WarrantyUntil) &&
        (x.IntervalDays is null || x.IntervalDays is >= 1 and <= 3650);
    private static void Apply(MaintenanceTask target, MaintenanceInput x)
    {
        target.Title = x.Title.Trim(); target.Asset = x.Asset.Trim(); target.ModelNumber = Clean(x.ModelNumber);
        target.WarrantyUntil = x.WarrantyUntil; target.ManualUrl = Clean(x.ManualUrl); target.Notes = Clean(x.Notes);
        target.DueDate = x.DueDate; target.IntervalDays = x.IntervalDays;
    }
    private static async Task<IResult> SaveMaintenance(MaintenanceInput x, NookDbContext db, CancellationToken ct)
    {
        if (!Valid(x)) return Invalid("Check the task, asset, dates, interval and manual URL.");
        var task = new MaintenanceTask(); Apply(task, x); db.MaintenanceTasks.Add(task);
        await db.SaveChangesAsync(ct); return Results.Ok(task);
    }
    private static async Task<IResult> UpdateMaintenance(int id, MaintenanceInput x, NookDbContext db, CancellationToken ct)
    {
        if (!Valid(x)) return Invalid("Check the task, asset, dates, interval and manual URL.");
        var task = await db.MaintenanceTasks.FindAsync([id], ct);
        if (task is null) return Results.NotFound();
        Apply(task, x); await db.SaveChangesAsync(ct); return Results.Ok(task);
    }
    private static async Task<IResult> CompleteMaintenance(int id, CompletionInput input, NookDbContext db, CancellationToken ct)
    {
        if (!ValidDate(input.CompletedDate) || input.CompletedDate > DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1)) ||
            !Optional(input.Notes, 1000)) return Invalid("Enter a valid completion date and notes.");
        await using var tx = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, ct);
        var task = await db.MaintenanceTasks.FindAsync([id], ct);
        if (task is null) return Results.NotFound();
        if (task.LastCompletedDate is { } last && input.CompletedDate <= last)
            return Invalid("This task has already been completed on that date or a later date.");
        db.MaintenanceLogs.Add(new MaintenanceLog { MaintenanceTaskId = id,
            CompletedDate = input.CompletedDate, Notes = Clean(input.Notes) });
        task.LastCompletedDate = input.CompletedDate;
        task.DueDate = task.IntervalDays is int days ? input.CompletedDate.AddDays(days) : null;
        await db.SaveChangesAsync(ct); await tx.CommitAsync(ct); return Results.Ok(task);
    }
    private static async Task<IResult> DeleteMaintenance(int id, NookDbContext db, CancellationToken ct)
    {
        var item = await db.MaintenanceTasks.FindAsync([id], ct);
        if (item is null) return Results.NotFound();
        db.MaintenanceTasks.Remove(item); await db.SaveChangesAsync(ct); return Results.NoContent();
    }

    public sealed record RecurringInput(string Description, string Category, decimal Amount, DateOnly NextDate, bool IsActive);

    private static bool Valid(RecurringInput x) =>
        Text(x.Description, 200) && Text(x.Category, 80) && x.Amount >= 0 &&
        x.Amount <= 9999999999.99m && decimal.Round(x.Amount, 2) == x.Amount &&
        ValidDate(x.NextDate) && x.NextDate.Day == 1;

    private static async Task<IResult> SaveRecurring(RecurringInput x, NookDbContext db, CancellationToken ct)
    {
        if (!Valid(x) || x.NextDate < RecurringExpenseService.MonthStart(RecurringExpenseService.Today))
            return Invalid("Enter a valid monthly schedule starting this month or later.");
        var schedule = new RecurringExpense { Description = x.Description.Trim(), Category = x.Category.Trim(),
            Amount = x.Amount, NextDate = x.NextDate, IsActive = x.IsActive };
        db.RecurringExpenses.Add(schedule);
        await db.SaveChangesAsync(ct);
        return Results.Ok(schedule);
    }

    private static async Task<IResult> UpdateRecurring(int id, RecurringInput x, NookDbContext db,
        RecurringExpenseService recurring, CancellationToken ct)
    {
        if (!Valid(x)) return Invalid("Enter a valid recurring expense.");
        await using var tx = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, ct);
        // Materialise already-due months using the old terms before editing future defaults.
        await recurring.GenerateInsideTransactionAsync(ct);
        var schedule = await db.RecurringExpenses.FindAsync([id], ct);
        if (schedule is null) return Results.NotFound();
        schedule.Description = x.Description.Trim();
        schedule.Category = x.Category.Trim();
        schedule.Amount = x.Amount;
        if (!schedule.IsActive && x.IsActive)
        {
            var thisMonth = RecurringExpenseService.MonthStart(RecurringExpenseService.Today);
            var first = RecurringExpenseService.Today.Day == 1 ? thisMonth : thisMonth.AddMonths(1);
            if (schedule.NextDate < first) schedule.NextDate = first;
        }
        schedule.IsActive = x.IsActive;
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Results.Ok(schedule);
    }

    private static bool Valid(ExpenseInput x) =>
        Text(x.Description, 200) && Text(x.Category, 80) && Optional(x.Notes, 1000) &&
        x.Amount >= 0 && x.Amount <= 9999999999.99m && decimal.Round(x.Amount, 2) == x.Amount &&
        ValidDate(x.ExpenseDate) && ValidDate(x.DueDate) && ValidDate(x.PaidDate);
    private static void Apply(HouseholdExpense target, ExpenseInput x)
    {
        target.Description = x.Description.Trim(); target.Category = x.Category.Trim(); target.Amount = x.Amount;
        target.ExpenseDate = x.ExpenseDate; target.DueDate = x.DueDate; target.PaidDate = x.PaidDate; target.Notes = Clean(x.Notes);
    }
    private static async Task<IResult> SaveExpense(ExpenseInput x, NookDbContext db, CancellationToken ct)
    {
        if (!Valid(x)) return Invalid("Enter a valid description, category, amount and dates.");
        var item = new HouseholdExpense(); Apply(item, x); db.HouseholdExpenses.Add(item);
        await db.SaveChangesAsync(ct); return Results.Ok(item);
    }
    private static async Task<IResult> UpdateExpense(int id, ExpenseInput x, NookDbContext db, CancellationToken ct)
    {
        if (!Valid(x)) return Invalid("Enter a valid description, category, amount and dates.");
        var item = await db.HouseholdExpenses.FindAsync([id], ct);
        if (item is null) return Results.NotFound();
        Apply(item, x); await db.SaveChangesAsync(ct); return Results.Ok(item);
    }
    private static async Task<IResult> DeleteExpense(int id, NookDbContext db, CancellationToken ct)
    {
        var item = await db.HouseholdExpenses.FindAsync([id], ct);
        if (item is null) return Results.NotFound();
        db.HouseholdExpenses.Remove(item); await db.SaveChangesAsync(ct); return Results.NoContent();
    }

    private static bool Valid(ReadingInput x) =>
        UtilityTypes.Contains(x.UtilityType) && Text(x.MeterName, 100) &&
        x.Reading >= 0 && x.Reading <= 999999999999999.999m && decimal.Round(x.Reading, 3) == x.Reading &&
        ValidDate(x.ReadingDate) && x.ReadingDate <= DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1)) && Optional(x.Notes, 500);
    private static void Apply(UtilityReading target, ReadingInput x)
    {
        target.UtilityType = x.UtilityType; target.MeterName = x.MeterName.Trim();
        target.Reading = x.Reading; target.ReadingDate = x.ReadingDate; target.Notes = Clean(x.Notes);
    }
    private static async Task<IResult> SaveReading(ReadingInput x, NookDbContext db, CancellationToken ct)
    {
        if (!Valid(x)) return Invalid("Enter a valid meter, cumulative reading and date.");
        var item = new UtilityReading(); Apply(item, x); db.UtilityReadings.Add(item);
        await db.SaveChangesAsync(ct); return Results.Ok(item);
    }
    private static async Task<IResult> UpdateReading(int id, ReadingInput x, NookDbContext db, CancellationToken ct)
    {
        if (!Valid(x)) return Invalid("Enter a valid meter, cumulative reading and date.");
        var item = await db.UtilityReadings.FindAsync([id], ct);
        if (item is null) return Results.NotFound();
        Apply(item, x); await db.SaveChangesAsync(ct); return Results.Ok(item);
    }
    private static async Task<IResult> DeleteReading(int id, NookDbContext db, CancellationToken ct)
    {
        var item = await db.UtilityReadings.FindAsync([id], ct);
        if (item is null) return Results.NotFound();
        db.UtilityReadings.Remove(item); await db.SaveChangesAsync(ct); return Results.NoContent();
    }
}
