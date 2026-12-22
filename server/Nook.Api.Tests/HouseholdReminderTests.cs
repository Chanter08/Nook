using Nook.Api.Models;
using Nook.Api.Services;

namespace Nook.Api.Tests;

public class HouseholdReminderTests
{
    private static readonly DateOnly Today = new(2026, 12, 22);

    [Fact]
    public void OverdueItemsRepeatWeeklyNotDaily()
    {
        var days = Enumerable.Range(0, 16).Where(n => HouseholdReminders.RemindOverdue(Today.AddDays(-n), Today)).ToArray();
        Assert.Equal(new[] { 1, 7, 14 }, days);
    }

    [Fact]
    public void BuildsBillMaintenanceAndOverdueChoreReminders()
    {
        Chore[] chores =
        [
            new() { ChoreId = 1, Title = "Bins", DueDate = Today.AddDays(-1) },
            new() { ChoreId = 2, Title = "Done", DueDate = Today.AddDays(-1), IsCompleted = true },
            // Due today already has its own reminder.
            new() { ChoreId = 3, Title = "Today", DueDate = Today }
        ];
        HouseholdExpense[] bills =
        [
            new() { Id = 1, Description = "Internet", DueDate = Today.AddDays(1) },
            new() { Id = 2, Description = "Water", DueDate = Today },
            new() { Id = 3, Description = "Paid", DueDate = Today, PaidDate = Today },
            new() { Id = 4, Description = "Old", DueDate = Today.AddDays(-3) }
        ];
        MaintenanceTask[] maintenance = [new() { Id = 1, Title = "Clean filters", Asset = "Bedroom AC", DueDate = Today }];

        var reminders = HouseholdReminders.Build(Today, chores, bills, maintenance);

        Assert.Equal(new[] { "Chore overdue: Bins", "Bill due tomorrow: Internet", "Bill due today: Water", "Maintenance due today: Clean filters · Bedroom AC" },
            reminders.Select(r => r.Title + ": " + r.Body).ToArray());
        Assert.Equal(reminders.Count, reminders.Select(r => r.Key).Distinct().Count());
    }
}
