using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;
using Nook.Api.DTOs;
using Nook.Api.Models;

namespace Nook.Api.Services;

public sealed record WebRecipe(string ExternalId, string SourceName, string SourceUrl,
    string License, string LicenseUrl, CreateRecipeRequest Recipe,
    bool CanImport = true, string? Attribution = null, bool HasIngredientData = true)
{
    public bool CanPlan => CanImport && HasIngredientData && Recipe.Ingredients.Count > 0 && Recipe.Steps.Count > 0 &&
        Recipe.MealTypes.Any(t => RecipeCategories.MealSlots.Contains(t, StringComparer.OrdinalIgnoreCase)) &&
        !RecipeCategories.IsComponent(Recipe.MealTypes);

    public Recipe ToCandidate() => new()
    {
        Name = Recipe.Name, Servings = Recipe.Servings, ImageUrl = Recipe.ImageUrl,
        Calories = Recipe.Calories, ProteinGrams = Recipe.ProteinGrams,
        RecipeCuisines = Recipe.Cuisines.Select(c => new RecipeCuisine { Cuisine = new Cuisine { Name = c } }).ToList(),
        RecipeRecipeTypes = Recipe.MealTypes.Select(t => new RecipeRecipeType { RecipeType = new RecipeType { Name = t } }).ToList(),
        PrepTimeMinutes = Recipe.PrepTimeMinutes, CookTimeMinutes = Recipe.CookTimeMinutes,
        RecipeIngredients = Recipe.Ingredients.Select((i, index) => new RecipeIngredient
        {
            Ingredient = new Ingredient { Name = i.Name }, Quantity = i.Quantity,
            Unit = i.Unit, Notes = i.Notes, SortOrder = index
        }).ToList()
    };
}

/// <summary>Downloads a public licensed recipe file; never sends pantry contents to a provider.</summary>
public sealed class WebRecipeCatalog(IHttpClientFactory clients, IMemoryCache cache, ILogger<WebRecipeCatalog> logger)
{
    public const string SourceUrl = "https://theunitools.com/en/data";
    public const string DataUrl = "https://theunitools.com/data/unitools-recipes-v1.json";
    public const string LicenseUrl = "https://creativecommons.org/licenses/by-sa/4.0/";
    private const int MaxBytes = 8 * 1024 * 1024;
    private static readonly SemaphoreSlim Gate = new(1, 1);

    public async Task<IReadOnlyList<WebRecipe>> GetAsync(CancellationToken ct)
    {
        const string key = "web-recipes-unitools-v2";
        if (cache.TryGetValue<IReadOnlyList<WebRecipe>>(key, out var cached) && cached is not null) return cached;
        await Gate.WaitAsync(ct);
        try
        {
            if (cache.TryGetValue<IReadOnlyList<WebRecipe>>(key, out cached) && cached is not null) return cached;
            using var client = clients.CreateClient("web-recipes");
            using var deadline = CancellationTokenSource.CreateLinkedTokenSource(ct);
            deadline.CancelAfter(TimeSpan.FromSeconds(15));
            using var response = await client.GetAsync(DataUrl, HttpCompletionOption.ResponseHeadersRead, deadline.Token);
            response.EnsureSuccessStatusCode();
            if (response.Content.Headers.ContentLength > MaxBytes)
                throw new InvalidDataException("Recipe catalogue exceeds the size limit.");
            await using var stream = await response.Content.ReadAsStreamAsync(deadline.Token);
            using var buffer = new MemoryStream();
            var chunk = new byte[16384];
            int read;
            while ((read = await stream.ReadAsync(chunk.AsMemory(), deadline.Token)) > 0)
            {
                if (buffer.Length + read > MaxBytes) throw new InvalidDataException("Recipe catalogue exceeds the size limit.");
                buffer.Write(chunk, 0, read);
            }
            buffer.Position = 0;
            using var document = await JsonDocument.ParseAsync(buffer, cancellationToken: deadline.Token);
            var recipes = Parse(document.RootElement);
            if (recipes.Count == 0) throw new InvalidDataException("No valid licensed recipes found.");
            cache.Set<IReadOnlyList<WebRecipe>>(key, recipes, TimeSpan.FromHours(12));
            return recipes;
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException or IOException or InvalidOperationException ||
            ex is InvalidDataException ||
            ex is OperationCanceledException && !ct.IsCancellationRequested)
        {
            logger.LogWarning("Online recipe catalogue unavailable: {FailureType}", ex.GetType().Name);
            throw new WebRecipeUnavailableException();
        }
        finally { Gate.Release(); }
    }

    public static IReadOnlyList<WebRecipe> Parse(JsonElement root)
    {
        if (Text(root, "license") != "CC BY-SA 4.0" ||
            Field(root, "recipes").ValueKind != JsonValueKind.Array)
            throw new InvalidDataException("Unexpected catalogue format or license.");
        var result = new List<WebRecipe>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var item in Field(root, "recipes").EnumerateArray().Take(2000))
        {
            var id = Text(item, "slug");
            var name = English(item, "name");
            var servings = Integer(item, "baseServings");
            if (string.IsNullOrWhiteSpace(id) || id.Length > 150 || string.IsNullOrWhiteSpace(name) ||
                name.Length > 150 || servings is not (> 0 and <= 100) ||
                Field(item, "ingredients").ValueKind != JsonValueKind.Array ||
                Field(item, "steps").ValueKind != JsonValueKind.Array) continue;

            var ingredients = new List<CreateRecipeIngredientRequest>();
            var valid = true;
            foreach (var row in Field(item, "ingredients").EnumerateArray())
            {
                var ingredient = English(row, "name");
                if (string.IsNullOrWhiteSpace(ingredient) || ingredient.Length > 150)
                { valid = false; break; }
                var unit = Text(row, "unit");
                var quantity = Number(row, "quantity");
                if (unit == "toTaste") { unit = null; quantity = null; }
                if (unit is "piece" or "pieces") unit = "each";
                if (unit?.Length > 50 || quantity is < 0 or > 9999999) { valid = false; break; }
                ingredients.Add(new CreateRecipeIngredientRequest
                {
                    Name = ingredient, Quantity = quantity is null ? null : decimal.Round(quantity.Value, 2),
                    Unit = unit, Notes = English(row, "note")
                });
            }
            var steps = Field(item, "steps").EnumerateArray().Select(step => English(step, "text")).ToList();
            if (!valid || ingredients.Count is 0 or > 100 || steps.Count is 0 or > 100 ||
                steps.Any(string.IsNullOrWhiteSpace) || !seen.Add(id)) continue;
            var nutrition = Field(item, "nutritionPerServing");
            var recipe = new CreateRecipeRequest
            {
                Name = name, Description = English(item, "summary"), Servings = servings,
                PrepTimeMinutes = Integer(item, "prepMinutes"), CookTimeMinutes = Integer(item, "cookMinutes"),
                Calories = Integer(nutrition, "calories"), ProteinGrams = Number(nutrition, "protein"),
                CarbohydrateGrams = Number(nutrition, "carbs"), FatGrams = Number(nutrition, "fat"),
                MealTypes = MealTypes(Text(item, "category")),
                Ingredients = ingredients,
                Steps = steps.Select(step => new CreateRecipeStepRequest { Instruction = step! }).ToList()
            };
            result.Add(new WebRecipe(id, "UniTools", SourceUrl, "CC BY-SA 4.0", LicenseUrl, recipe));
        }
        return result;
    }

    private static List<string> MealTypes(string? category) => RecipeCategories.FromExternal(category);
    private static JsonElement Field(JsonElement item, string key) =>
        item.ValueKind == JsonValueKind.Object && item.TryGetProperty(key, out var value) ? value : default;
    private static string? Text(JsonElement item, string key)
    {
        var value = Field(item, key);
        return value.ValueKind == JsonValueKind.String ? value.GetString()?.Trim() : null;
    }
    private static string? English(JsonElement item, string key) => Text(Field(item, key), "en");
    private static decimal? Number(JsonElement item, string key)
    {
        var value = Field(item, key);
        return value.ValueKind == JsonValueKind.Number && value.TryGetDecimal(out var n) ? n : null;
    }
    private static int? Integer(JsonElement item, string key)
    {
        var value = Field(item, key);
        return value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out var n) && n >= 0 ? n : null;
    }
}

public sealed class WebRecipeUnavailableException : Exception { }
