namespace Nook.Api.DTOs.Shopping;

public class ShoppingListItemResponse
{
    public int Id { get; set; }
    public int? IngredientId { get; set; }
    public int? ShoppingCatalogItemId { get; set; }
    public string Name { get; set; } = string.Empty;
    public decimal? Quantity { get; set; }
    public string? Unit { get; set; }
    public string? PackageType { get; set; }
    public decimal? PackageSize { get; set; }
    public string? Notes { get; set; }
    public string? Category { get; set; }
    public string Origin { get; set; } = string.Empty;
}