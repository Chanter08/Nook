namespace Nook.Api.DTOs;

public class AddRecipeToShoppingRequest
{
    public List<int> RecipeIngredientIds { get; set; } = [];
    /// <summary>Scale amounts to this many servings; omit to use the recipe as written.</summary>
    public int? Servings { get; set; }
}