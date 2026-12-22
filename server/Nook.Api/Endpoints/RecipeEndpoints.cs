using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.DTOs;
using Nook.Api.Models;
using Nook.Api.DTOs.Recipes;
using Nook.Api.Services;

namespace Nook.Api.Endpoints;

public static class RecipeEndpoints
{
    public static IEndpointRouteBuilder MapRecipeEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/recipes");

        group.MapGet("", GetRecipes);
        group.MapGet("/options", GetOptions);
        group.MapPost("", CreateRecipe);
        group.MapGet("/{id:int}", GetRecipe);
        group.MapPut("/{id:int}", UpdateRecipe);
        group.MapDelete("/{id:int}", ArchiveRecipe);
        group.MapPut("/{id:int}/categories", UpdateCategories);

        return app;
    }

    private static async Task<IResult> GetRecipes(NookDbContext db)
    {
        var recipes = await db.Recipes
            .AsNoTracking()
            .Where(r => !r.IsArchived)
            .OrderBy(r => r.Name)
            .Select(r => new RecipeSummaryResponse
            {
                Id = r.RecipeId,
                Name = r.Name,
                Description = r.Description,
                PrepTimeMinutes = r.PrepTimeMinutes,
                CookTimeMinutes = r.CookTimeMinutes,
                TotalTimeMinutes = (r.PrepTimeMinutes ?? 0) + (r.CookTimeMinutes ?? 0),
                Servings = r.Servings,
                ImageUrl = r.ImageUrl,
                Calories = r.Calories,
                ProteinGrams = r.ProteinGrams,
                CarbohydrateGrams = r.CarbohydrateGrams,
                FatGrams = r.FatGrams,
                MealTypes = r.RecipeRecipeTypes
                .Select(x => x.RecipeType.Name)
                .OrderBy(x => x)
                .ToList(),
                Cuisines = r.RecipeCuisines
                .Select(x => x.Cuisine.Name)
                .OrderBy(x => x)
                .ToList()
            })
            .ToListAsync();

        return Results.Ok(recipes);
    }

    private static async Task<IResult> GetRecipe(int id, NookDbContext db)
    {
        var recipe = await db.Recipes
            .AsNoTracking()
            .Where(r => r.RecipeId == id && !r.IsArchived)
            .Select(r => new RecipeSummaryResponse
            {
                Id = r.RecipeId,
                Name = r.Name,
                Description = r.Description,
                PrepTimeMinutes = r.PrepTimeMinutes,
                CookTimeMinutes = r.CookTimeMinutes,
                TotalTimeMinutes = (r.PrepTimeMinutes ?? 0) + (r.CookTimeMinutes ?? 0),
                Servings = r.Servings,
                ImageUrl = r.ImageUrl,
                Calories = r.Calories,
                ProteinGrams = r.ProteinGrams,
                CarbohydrateGrams = r.CarbohydrateGrams,
                FatGrams = r.FatGrams
            })
            .FirstOrDefaultAsync();

        if (recipe is null)
        {
            return Results.NotFound();
        }

        var mealTypes = await db.Recipes
            .AsNoTracking()
            .Where(r => r.RecipeId == id)
            .SelectMany(r => r.RecipeRecipeTypes)
            .OrderBy(x => x.RecipeType.Name)
            .Select(x => x.RecipeType.Name)
            .ToListAsync();

        var cuisines = await db.Recipes
            .AsNoTracking()
            .Where(r => r.RecipeId == id)
            .SelectMany(r => r.RecipeCuisines)
            .OrderBy(x => x.Cuisine.Name)
            .Select(x => x.Cuisine.Name)
            .ToListAsync();

        var ingredients = await db.Recipes
            .AsNoTracking()
            .Where(r => r.RecipeId == id)
            .SelectMany(r => r.RecipeIngredients)
            .OrderBy(x => x.SortOrder)
            .Select(x => new RecipeIngredientResponse
            {
                Id = x.RecipeIngredientId,
                Name = x.Ingredient.Name,
                Quantity = x.Quantity,
                Unit = x.Unit,
                Notes = x.Notes
            })
            .ToListAsync();

        var steps = await db.Recipes
            .AsNoTracking()
            .Where(r => r.RecipeId == id)
            .SelectMany(r => r.RecipeSteps)
            .OrderBy(x => x.StepNumber)
            .Select(x => new RecipeStepResponse
            {
                StepNumber = x.StepNumber,
                Instruction = x.Instruction
            })
            .ToListAsync();

        return Results.Ok(new RecipeDetailResponse
        {
            Id = recipe.Id,
            Name = recipe.Name,
            Description = recipe.Description,
            PrepTimeMinutes = recipe.PrepTimeMinutes,
            CookTimeMinutes = recipe.CookTimeMinutes,
            TotalTimeMinutes = recipe.TotalTimeMinutes,
            Servings = recipe.Servings,
            ImageUrl = recipe.ImageUrl,
            Calories = recipe.Calories,
            ProteinGrams = recipe.ProteinGrams,
            CarbohydrateGrams = recipe.CarbohydrateGrams,
            FatGrams = recipe.FatGrams,
            MealTypes = mealTypes,
            Cuisines = cuisines,
            Ingredients = ingredients,
            Steps = steps
        });
    }

    private static async Task<IResult> CreateRecipe(CreateRecipeRequest request, NookDbContext db)
    {
        if (ValidationError(request) is { } error) return Results.BadRequest(new { message = error });

        var recipe = await BuildRecipeAsync(request, db);
        db.Recipes.Add(recipe);
        await db.SaveChangesAsync();
        return Results.Created($"/api/recipes/{recipe.RecipeId}", new CreateRecipeResponse { Id = recipe.RecipeId });
    }

    public static string? ValidationError(CreateRecipeRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name)) return "Recipe name is required.";
        if (request.Name.Trim().Length > 200) return "Keep the recipe name under 200 characters.";
        if (request.Ingredients is null || !request.Ingredients.Any(i => !string.IsNullOrWhiteSpace(i?.Name)))
            return "Add at least one ingredient.";
        if (request.Steps is null || !request.Steps.Any(s => !string.IsNullOrWhiteSpace(s?.Instruction)))
            return "Add at least one method step.";
        if (request.Ingredients.Any(i => i is null || i.Name is null) || request.Steps.Any(s => s is null || s.Instruction is null) ||
            request.MealTypes is null || request.MealTypes.Any(t => t is null) ||
            request.Cuisines is null || request.Cuisines.Any(c => c is null)) return "The recipe is incomplete.";
        // Cooking history and the shopping catalogue store names of up to 150 characters.
        if (request.Ingredients.Any(i => i.Name.Trim().Length > 150 || i.Unit?.Trim().Length > 50))
            return "Keep ingredient names under 150 characters and units under 50.";
        if (request.Ingredients.Any(i => i.Quantity is < 0 or > 9999999)) return "Check the ingredient quantities.";
        if (request.Servings is < 1 or > 100) return "Servings must be between 1 and 100.";
        if (request.PrepTimeMinutes is < 0 or > 10080 || request.CookTimeMinutes is < 0 or > 10080)
            return "Check the preparation and cooking times.";
        if (request.Calories is < 0 or > 100000 || request.ProteinGrams is < 0 or > 100000 ||
            request.CarbohydrateGrams is < 0 or > 100000 || request.FatGrams is < 0 or > 100000)
            return "Check the nutrition values.";
        return null;
    }

    private static async Task<IResult> UpdateRecipe(int id, CreateRecipeRequest request, NookDbContext db, CancellationToken ct)
    {
        if (ValidationError(request) is { } error) return Results.BadRequest(new { message = error });
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var updated = await ApplyRecipeAsync(id, request, db, ct);
        if (!updated) return Results.NotFound(new { message = "Recipe not found." });
        await transaction.CommitAsync(ct);
        return Results.NoContent();
    }

    // Replaces ingredients and steps. Cooking history keeps its own names and amounts.
    public static async Task<bool> ApplyRecipeAsync(int id, CreateRecipeRequest request, NookDbContext db, CancellationToken ct = default)
    {
        var recipe = await db.Recipes
            .Include(r => r.RecipeIngredients).Include(r => r.RecipeSteps)
            .Include(r => r.RecipeRecipeTypes).Include(r => r.RecipeCuisines)
            .AsSplitQuery().SingleOrDefaultAsync(r => r.RecipeId == id && !r.IsArchived, ct);
        if (recipe is null) return false;

        var draft = await BuildRecipeAsync(request, db);
        recipe.Name = draft.Name;
        recipe.Description = draft.Description;
        recipe.PrepTimeMinutes = draft.PrepTimeMinutes;
        recipe.CookTimeMinutes = draft.CookTimeMinutes;
        recipe.Servings = draft.Servings;
        recipe.ImageUrl = draft.ImageUrl;
        recipe.Calories = draft.Calories;
        recipe.ProteinGrams = draft.ProteinGrams;
        recipe.CarbohydrateGrams = draft.CarbohydrateGrams;
        recipe.FatGrams = draft.FatGrams;

        db.RecipeIngredients.RemoveRange(recipe.RecipeIngredients.ToList());
        db.RecipeSteps.RemoveRange(recipe.RecipeSteps.ToList());
        foreach (var item in draft.RecipeIngredients)
            db.RecipeIngredients.Add(new RecipeIngredient { Recipe = recipe, Ingredient = item.Ingredient,
                Quantity = item.Quantity, Unit = item.Unit, Notes = item.Notes, SortOrder = item.SortOrder });
        foreach (var step in draft.RecipeSteps)
            db.RecipeSteps.Add(new RecipeStep { Recipe = recipe, StepNumber = step.StepNumber, Instruction = step.Instruction });

        // Keep links that did not change; replacing a row with the same key is a conflict.
        var typeIds = draft.RecipeRecipeTypes.Select(t => t.RecipeType.RecipeTypeId).ToHashSet();
        var cuisineIds = draft.RecipeCuisines.Select(c => c.Cuisine.CuisineId).ToHashSet();
        foreach (var link in recipe.RecipeRecipeTypes.Where(t => !typeIds.Contains(t.RecipeTypeId)).ToList()) db.RecipeRecipeTypes.Remove(link);
        foreach (var link in recipe.RecipeCuisines.Where(c => !cuisineIds.Contains(c.CuisineId)).ToList()) db.RecipeCuisines.Remove(link);
        foreach (var typeId in typeIds.Except(recipe.RecipeRecipeTypes.Select(t => t.RecipeTypeId)).ToList())
            db.RecipeRecipeTypes.Add(new RecipeRecipeType { RecipeId = id, RecipeTypeId = typeId });
        foreach (var cuisineId in cuisineIds.Except(recipe.RecipeCuisines.Select(c => c.CuisineId)).ToList())
            db.RecipeCuisines.Add(new RecipeCuisine { RecipeId = id, CuisineId = cuisineId });

        await db.SaveChangesAsync(ct);
        return true;
    }

    // Archived rather than deleted, so past plans and cooking history still make sense.
    private static async Task<IResult> ArchiveRecipe(int id, NookDbContext db, CancellationToken ct)
    {
        var recipe = await db.Recipes.SingleOrDefaultAsync(r => r.RecipeId == id && !r.IsArchived, ct);
        if (recipe is null) return Results.NotFound(new { message = "Recipe not found." });

        var today = RecurringExpenseService.Today;
        var planned = await db.MealPlanEntries.AsNoTracking()
            .Where(p => p.RecipeId == id && p.PlanDate >= today)
            .OrderBy(p => p.PlanDate).Select(p => p.PlanDate).ToListAsync(ct);
        if (planned.Count > 0)
            return Results.Conflict(new { message = "This recipe is planned for " +
                string.Join(", ", planned.Distinct().Take(3).Select(d => d.ToString("d MMM", System.Globalization.CultureInfo.InvariantCulture))) +
                ". Remove it from the meal plan first." });

        recipe.IsArchived = true;
        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }

    // Shared creation logic. Caller owns the transaction and SaveChanges.
    public static async Task<Recipe> BuildRecipeAsync(CreateRecipeRequest request, NookDbContext db, string? descriptionOverride = null)
    {
        var name = request.Name.Trim();
        var recipe = new Recipe
        {
            Name = name,
            Description = descriptionOverride ?? (string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim()),
            PrepTimeMinutes = request.PrepTimeMinutes,
            CookTimeMinutes = request.CookTimeMinutes,
            Servings = request.Servings,
            ImageUrl = string.IsNullOrWhiteSpace(request.ImageUrl) ? null : request.ImageUrl.Trim(),
            Calories = request.Calories,
            ProteinGrams = request.ProteinGrams,
            CarbohydrateGrams = request.CarbohydrateGrams,
            FatGrams = request.FatGrams,
            CreatedDate = DateTime.UtcNow,
            IsArchived = false
        };

        for (var i = 0; i < request.Ingredients.Count; i++)
        {
            var item = request.Ingredients[i];
            var ingredientName = item.Name.Trim();

            if (string.IsNullOrWhiteSpace(ingredientName)) continue;

            var normalizedName = ingredientName.ToLower();

            var ingredient = db.Ingredients.Local.FirstOrDefault(x => x.Name.Equals(ingredientName, StringComparison.OrdinalIgnoreCase))
                ?? await db.Ingredients.FirstOrDefaultAsync(x => x.Name.ToLower() == normalizedName);

            if (ingredient is null)
            {
                ingredient = new Ingredient
                {
                    Name = ingredientName,
                    DefaultUnit = string.IsNullOrWhiteSpace(item.Unit) ? null : item.Unit.Trim()
                };

                db.Ingredients.Add(ingredient);
            }

            recipe.RecipeIngredients.Add(new RecipeIngredient
            {
                Ingredient = ingredient,
                Quantity = item.Quantity,
                Unit = string.IsNullOrWhiteSpace(item.Unit) ? null : item.Unit.Trim(),
                Notes = string.IsNullOrWhiteSpace(item.Notes) ? null : item.Notes.Trim(),
                SortOrder = i + 1
            });
        }

        for (var i = 0; i < request.Steps.Count; i++)
        {
            var instruction = request.Steps[i].Instruction.Trim();

            if (string.IsNullOrWhiteSpace(instruction)) continue;

            recipe.RecipeSteps.Add(new RecipeStep
            {
                StepNumber = i + 1,
                Instruction = instruction
            });
        }

        var requestedMealTypes = request.MealTypes
            .Select(x => x.Trim())
            .Where(x => x.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var mealTypes = await db.RecipeTypes
            .Where(x => requestedMealTypes.Contains(x.Name))
            .ToListAsync();

        foreach (var mealType in mealTypes)
        {
            recipe.RecipeRecipeTypes.Add(new RecipeRecipeType
            {
                RecipeType = mealType
            });
        }

        var requestedCuisines = request.Cuisines
            .Select(x => x.Trim())
            .Where(x => x.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var cuisines = await db.Cuisines
            .Where(x => requestedCuisines.Contains(x.Name))
            .ToListAsync();

        foreach (var cuisine in cuisines)
        {
            recipe.RecipeCuisines.Add(new RecipeCuisine
            {
                Cuisine = cuisine
            });
        }

        return recipe;
    }

    public sealed record CategoryUpdate(string[] Categories);

    private static async Task<IResult> UpdateCategories(int id, CategoryUpdate request, NookDbContext db, CancellationToken ct)
    {
        if (request.Categories is null || request.Categories.Length > 30 ||
            request.Categories.Any(c => string.IsNullOrWhiteSpace(c) || c.Length > 100))
            return Results.BadRequest(new { message = "Select valid recipe categories." });
        var names = request.Categories.Select(c => c.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
        var types = await db.RecipeTypes.ToListAsync(ct);
        var selected = types.Where(t => names.Contains(t.Name, StringComparer.OrdinalIgnoreCase))
            .GroupBy(t => t.Name, StringComparer.OrdinalIgnoreCase).Select(g => g.OrderBy(t => t.RecipeTypeId).First()).ToList();
        if (selected.Count != names.Length)
            return Results.BadRequest(new { message = "One or more categories are not recognised." });
        var recipe = await db.Recipes.Include(r => r.RecipeRecipeTypes)
            .SingleOrDefaultAsync(r => r.RecipeId == id && !r.IsArchived, ct);
        if (recipe is null) return Results.NotFound();
        var ids = selected.Select(t => t.RecipeTypeId).ToHashSet();
        foreach (var link in recipe.RecipeRecipeTypes.Where(t => !ids.Contains(t.RecipeTypeId)).ToList())
            db.RecipeRecipeTypes.Remove(link);
        foreach (var type in selected.Where(t => !recipe.RecipeRecipeTypes.Any(link => link.RecipeTypeId == t.RecipeTypeId)))
            recipe.RecipeRecipeTypes.Add(new RecipeRecipeType { RecipeTypeId = type.RecipeTypeId });
        await db.SaveChangesAsync(ct);
        return Results.Ok(selected.Select(t => t.Name).OrderBy(n => n).ToArray());
    }

    private static async Task<IResult> GetOptions(NookDbContext db)
    {
        var mealTypes = await db.RecipeTypes
            .AsNoTracking()
            .OrderBy(x => x.Name)
            .Select(x => x.Name)
            .ToListAsync();

        var cuisines = await db.Cuisines
            .AsNoTracking()
            .OrderBy(x => x.Name)
            .Select(x => x.Name)
            .ToListAsync();

        return Results.Ok(new RecipeOptionsResponse
        {
            MealTypes = mealTypes,
            Cuisines = cuisines
        });
    }
}