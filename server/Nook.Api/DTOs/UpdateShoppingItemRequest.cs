namespace Nook.Api.DTOs;

public class UpdateShoppingItemRequest
{
    public string Name { get; set; } = string.Empty;
    public decimal? Quantity { get; set; }
    public string? Unit { get; set; }
    public string? PackageType { get; set; }
    public decimal? PackageSize { get; set; }
    public string? Notes { get; set; }
    public string? Category { get; set; }
}