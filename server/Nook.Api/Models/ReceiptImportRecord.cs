namespace Nook.Api.Models;

public sealed class ReceiptImportRecord
{
    public string ReceiptHash { get; set; } = string.Empty;
    public bool PantryImported { get; set; }
    public bool ExpenseRecorded { get; set; }
}
