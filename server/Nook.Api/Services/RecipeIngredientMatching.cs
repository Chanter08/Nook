using System.Text.RegularExpressions;

namespace Nook.Api.Services;

public static partial class RecipeIngredientMatching
{
    // Only explicit equivalents, not generic meat-to-meat substitutions.
    public static string Canonical(string name) => RecipeCookingService.NormalizeName(name) switch
    {
        "short rib" or "short ribs" or "beef short rib" or "beef short ribs" or "beef short-rib" or "beef short-ribs" => "beef short ribs",
        "sirloin steak" or "sirloin steaks" or "beef sirloin steak" or "beef sirloin steaks" => "sirloin steak",
        "ribeye steak" or "ribeye steaks" or "rib-eye steak" or "rib eye steak" or "beef ribeye steak" => "ribeye steak",
        "chicken breast" or "chicken breasts" => "chicken breast",
        "boneless skinless chicken breast" or "boneless skinless chicken breasts" => "boneless skinless chicken breast",
        "chicken thigh" or "chicken thighs" => "chicken thighs",
        "beef mince" or "minced beef" or "ground beef" => "beef mince",
        "potato" or "potatoes" => "potatoes",
        "baby potato" or "baby potatoes" => "baby potatoes",
        "onion" or "onions" => "onion",
        "carrot" or "carrots" => "carrot",
        "shrimp" or "shrimps" => "shrimp",
        var other => other
    };

    // Tagliata describes a way of serving steak, not a specific cut. Flag for
    // confirmation instead of claiming that it is definitely sirloin or ribeye.
    public static bool PossibleSubstitute(string recipeName, string required, string stocked) =>
        recipeName.Contains("tagliata", StringComparison.OrdinalIgnoreCase) &&
        (Canonical(required) is "sirloin steak" or "ribeye steak") &&
        (Canonical(stocked) is "tagliata" or "beef tagliata" or "tagliata steak" or "beef tagliata steak");

    [GeneratedRegex(@"\b(beef|steak|short ribs?|tagliata|chicken|turkey|pork|lamb|salmon|cod|tuna|shrimp|prawns?|octopus|tofu|tempeh|lentils?|chickpeas?|beans|eggs?)\b", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex MainFoodPattern();
    [GeneratedRegex(@"\b(stock|broth|bouillon|seasoning|powder|sauce|paste|extract|flavour|flavor)\b", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex ExclusionPattern();

    [GeneratedRegex(@"\b(beef|steaks?|short ribs?|tagliata|chicken|turkey|pork|lamb|mutton|veal|duck|salmon|cod|tuna|fish|shrimp|prawns?|octopus|sausages?|bacon|ham|chorizo|anchovies|sardines|trout|haddock|sea bass|mince)\b", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex AnimalProteinPattern();

    public static int PrimaryTier(string name) =>
        ExclusionPattern().IsMatch(name) ? 0 : AnimalProteinPattern().IsMatch(name) ? 2 : MainFoodPattern().IsMatch(name) ? 1 : 0;
    public static bool IsMainIngredient(string name) => PrimaryTier(name) > 0;
}
