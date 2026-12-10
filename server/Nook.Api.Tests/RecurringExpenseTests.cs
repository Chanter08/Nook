using Nook.Api.Models;
using Nook.Api.Services;
using Xunit;

namespace Nook.Api.Tests;

public class RecurringExpenseTests
{
    [Fact]
    public void MonthlyScheduleCatchesUpAndDoesNotGenerateFutureBills()
    {
        var next = new DateOnly(2027, 1, 1);
        Assert.Empty(RecurringExpenseService.DueDates(next, new DateOnly(2026, 12, 31)));
        Assert.Equal(new[] { next, new DateOnly(2027, 2, 1), new DateOnly(2027, 3, 1) },
            RecurringExpenseService.DueDates(next, new DateOnly(2027, 3, 15)).ToArray());
    }

    [Fact]
    public void BillEditsDoNotChangeScheduleAndNewDefaultDoesNotChangeHistory()
    {
        var schedule = new RecurringExpense { Id = 1, Description = "Internet and TV subscription",
            Category = "Internet & subscriptions", Amount = 33.98m, IsActive = true };
        var first = RecurringExpenseService.CreateOccurrence(schedule, new DateOnly(2027, 1, 1));
        first.Amount = 12.50m;
        Assert.Equal(33.98m, schedule.Amount);
        Assert.Null(first.PaidDate);
        Assert.Equal(1, first.RecurringExpenseId);
        Assert.Equal(new DateOnly(2027, 1, 1), first.OccurrenceMonth);
        Assert.Equal(first.ExpenseDate, first.DueDate);
        schedule.Amount = 35.99m;
        var second = RecurringExpenseService.CreateOccurrence(schedule, new DateOnly(2027, 2, 1));
        Assert.Equal(35.99m, second.Amount);
        Assert.Equal(12.50m, first.Amount);
    }
}
