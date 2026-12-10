using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.Models;

namespace Nook.Api.Services;

public sealed class RecurringExpenseService(NookDbContext db)
{
    public static DateOnly Today => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeBySystemTimeZoneId(DateTimeOffset.UtcNow, "Europe/Malta").DateTime);
    public static DateOnly MonthStart(DateOnly date) => new(date.Year, date.Month, 1);

    // Advance the schedule and persist its bills in the same transaction. The unique
    // occurrence key also protects against duplicate bills from parallel requests.
    public async Task GenerateAsync(CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, ct);
        await GenerateInsideTransactionAsync(ct);
        await tx.CommitAsync(ct);
    }

    public async Task GenerateInsideTransactionAsync(CancellationToken ct)
    {
        var today = Today;
        var schedules = await db.RecurringExpenses.Where(x => x.IsActive && x.NextDate <= today)
            .OrderBy(x => x.Id).ToListAsync(ct);
        foreach (var schedule in schedules)
        {
            foreach (var date in DueDates(schedule.NextDate, today))
            {
                if (!await db.HouseholdExpenses.AnyAsync(x => x.RecurringExpenseId == schedule.Id && x.OccurrenceMonth == date, ct))
                    db.HouseholdExpenses.Add(CreateOccurrence(schedule, date));
                schedule.NextDate = date.AddMonths(1);
            }
        }
        await db.SaveChangesAsync(ct);
    }

    public static IEnumerable<DateOnly> DueDates(DateOnly next, DateOnly today)
    {
        for (var date = next; date <= today; date = date.AddMonths(1)) yield return date;
    }

    public static HouseholdExpense CreateOccurrence(RecurringExpense schedule, DateOnly date) => new()
    {
        RecurringExpenseId = schedule.Id, OccurrenceMonth = date,
        Description = schedule.Description, Category = schedule.Category,
        Amount = schedule.Amount, ExpenseDate = date, DueDate = date,
        PaidDate = null
    };
}

public sealed class RecurringExpenseWorker(IServiceScopeFactory scopes, ILogger<RecurringExpenseWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(5));
        do
        {
            try
            {
                using var scope = scopes.CreateScope();
                await scope.ServiceProvider.GetRequiredService<RecurringExpenseService>().GenerateAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
            catch (Exception ex) { logger.LogError(ex, "Recurring expense generation failed; will retry."); }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
