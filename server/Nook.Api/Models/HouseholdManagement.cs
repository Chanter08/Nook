namespace Nook.Api.Models;

public sealed class MaintenanceTask
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Asset { get; set; } = string.Empty;
    public string? ModelNumber { get; set; }
    public DateOnly? WarrantyUntil { get; set; }
    public string? ManualUrl { get; set; }
    public string? Notes { get; set; }
    public DateOnly? DueDate { get; set; }
    public int? IntervalDays { get; set; }
    public DateOnly? LastCompletedDate { get; set; }
}

public sealed class MaintenanceLog
{
    public int Id { get; set; }
    public int MaintenanceTaskId { get; set; }
    public DateOnly CompletedDate { get; set; }
    public string? Notes { get; set; }
}

public sealed class HouseholdExpense
{
    public int? RecurringExpenseId { get; set; }
    public DateOnly? OccurrenceMonth { get; set; }
    public int Id { get; set; }
    public string Description { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public DateOnly ExpenseDate { get; set; }
    public DateOnly? DueDate { get; set; }
    public DateOnly? PaidDate { get; set; }
    public string? Notes { get; set; }
}

public sealed class UtilityReading
{
    public int Id { get; set; }
    public string UtilityType { get; set; } = string.Empty;
    public string MeterName { get; set; } = string.Empty;
    public decimal Reading { get; set; }
    public DateOnly ReadingDate { get; set; }
    public string? Notes { get; set; }
}

public sealed class RecurringExpense
{
    public int Id { get; set; }
    public string Description { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public DateOnly NextDate { get; set; }
    public bool IsActive { get; set; }
}
