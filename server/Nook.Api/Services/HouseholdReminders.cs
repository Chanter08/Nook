using Nook.Api.Models;

namespace Nook.Api.Services;

public sealed record HouseholdReminder(string Kind, string Key, string Title, string Body, string Url);

/// <summary>Bills, maintenance and overdue chores that deserve a notification today.</summary>
public static class HouseholdReminders
{
    // Overdue items are mentioned the day after, then weekly, so they are not forgotten
    // but do not nag every morning.
    public static bool RemindOverdue(DateOnly due, DateOnly today)
    {
        var days = today.DayNumber - due.DayNumber;
        return days == 1 || (days > 1 && days % 7 == 0);
    }

    public static List<HouseholdReminder> Build(DateOnly today, IEnumerable<Chore> chores,
        IEnumerable<HouseholdExpense> bills, IEnumerable<MaintenanceTask> maintenance)
    {
        var result = new List<HouseholdReminder>();
        void Add(string kind, string item, string title, string body, string url) =>
            result.Add(new(kind, $"{item}:{today:yyyyMMdd}", title, body, url));

        foreach (var chore in chores.Where(c => !c.IsCompleted && c.DueDate is { } due && RemindOverdue(due, today)))
            Add("chore", $"chore-overdue:{chore.ChoreId}", "Chore overdue", chore.Title, "/us");

        foreach (var bill in bills.Where(b => b.PaidDate is null && b.DueDate is not null))
        {
            var due = bill.DueDate!.Value;
            var title = due == today.AddDays(1) ? "Bill due tomorrow"
                : due == today ? "Bill due today"
                : RemindOverdue(due, today) ? "Bill overdue" : null;
            if (title is not null) Add("household", $"bill:{bill.Id}", title, bill.Description, "/finances");
        }

        foreach (var task in maintenance.Where(t => t.DueDate is not null))
        {
            var due = task.DueDate!.Value;
            var title = due == today ? "Maintenance due today"
                : RemindOverdue(due, today) ? "Maintenance overdue" : null;
            if (title is not null) Add("household", $"maintenance:{task.Id}", title, $"{task.Title} · {task.Asset}", "/maintenance");
        }

        return result;
    }
}
