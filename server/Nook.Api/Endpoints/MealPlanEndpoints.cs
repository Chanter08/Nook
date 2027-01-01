using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.DTOs;
using Nook.Api.Models;
using Nook.Api.Services;
using Nook.Api.DTOs.MealPlan;

namespace Nook.Api.Endpoints;

public static class MealPlanEndpoints
{
    private static readonly string[] AllowedMealTypes =
    [
        "Breakfast",
        "Lunch",
        "Dinner",
        "Snack"
    ];

    public static IEndpointRouteBuilder MapMealPlanEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/meal-plan");

        group.MapGet("/week", GetWeek);
        group.MapGet("/suggestions", GetSuggestions);
        group.MapPost("/weekly-draft", DraftWeek);
        group.MapPost("/weekly-save", SaveWeek);
        group.MapPost("", AddEntry);
        group.MapPost("/batch", AddEntriesBatch);
        group.MapDelete("/{id:int}", DeleteEntry);
        group.MapPatch("/{id:int}/move", MoveEntry);

        return app;
    }

    private static async Task<IResult> GetSuggestions(DateOnly date, DateOnly today,
        MealSuggestionService service, RecipeDiscoveryCatalog catalog, NookDbContext db, CancellationToken ct, string? mealType = null,
        string mode = "expiry", int maxMissing = 2, bool assumeStaples = true, bool external = false,
        int offset = 0, bool includeNearMatches = false, string? q = null, string source = "all", bool withSources = false)
    {
        if (today == default || date < today || date.DayNumber - today.DayNumber > 90 ||
            Math.Abs(today.DayNumber - DateOnly.FromDateTime(DateTime.UtcNow).DayNumber) > 1 ||
            maxMissing < 0 || maxMissing > 100 || offset < 0 || offset > 10000 ||
            (q?.Length ?? 0) > 200 || !RecipeDiscoveryCatalog.SourceIds.Contains(source) || mode is not ("expiry" or "available" or "quick" or "variety" or "discover") ||
            (mealType is not null && (mealType.Length > 100 || (!AllowedMealTypes.Contains(mealType, StringComparer.OrdinalIgnoreCase) && !RecipeCategories.Components.Contains(mealType, StringComparer.OrdinalIgnoreCase) && !await db.RecipeTypes.AnyAsync(t => t.Name == mealType, ct)))))
            return Results.BadRequest(new { message = "Invalid suggestion date or filters." });
        try
        {
            var discovery = external ? await catalog.GetAsync(source, ct) : null;
            var results = await service.SuggestAsync(date, mealType, mode, maxMissing, today, ct, assumeStaples, discovery?.Recipes, offset, includeNearMatches, q);
            return withSources ? Results.Ok(new { results, unavailableSources = discovery?.UnavailableSources ?? [] }) : Results.Ok(results);
        }
        catch (WebRecipeUnavailableException)
        {
            return Results.Json(new { message = "Online recipe catalogue is temporarily unavailable. Saved recipes still work." },
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }
    }

    private static async Task<IResult> DraftWeek(WeeklyPlanOptions options, WeeklyMealPlanner planner, CancellationToken ct)
    {
        var today = RecurringExpenseService.Today;
        if (!WeeklyMealPlanner.ValidWindow(options.Start, today) ||
            options.MealTypes is null || options.MealTypes.Length is < 1 or > 4 ||
            options.MealTypes.Distinct().Count() != options.MealTypes.Length ||
            options.MealTypes.Any(t => !AllowedMealTypes.Contains(t)) ||
            (options.PreviousRecipeNames?.Length ?? 0) > 28 || (options.PreviousRecipeNames ?? []).Any(n => string.IsNullOrWhiteSpace(n) || n.Length > 200) ||
            (options.RejectedRecipeNames?.Length ?? 0) > 2000 || (options.RejectedRecipeNames ?? []).Any(n=>string.IsNullOrWhiteSpace(n)||n.Length>200) ||
            (options.KeepMeals?.Length ?? 0) > 28 || (options.KeepMeals ?? []).Any(e=>e is null ||
                (e.ExternalId is null ? e.RecipeId <= 0 : e.RecipeId != 0 || string.IsNullOrWhiteSpace(e.ExternalId)) ||
                (e.ExternalId?.Length ?? 0) > 200 || (e.ExternalId is not null && !options.IncludeOnline) || e.Servings is < 1 or > 12 ||
                !options.MealTypes.Contains(e.MealType) || e.Date < options.Start || e.Date >= options.Start.AddDays(7) || (options.SkipDates ?? []).Contains(e.Date)) ||
            (options.KeepMeals ?? []).Select(e=>(e.Date,e.MealType)).Distinct().Count() != (options.KeepMeals?.Length ?? 0) ||
            options.Servings is < 1 or > 12 || options.DiscoveryLevel is not ("familiar" or "balanced" or "adventurous") ||
            (options.PreferredCuisines?.Length ?? 0) > 30 || (options.PreferredCuisines ?? []).Any(c=>string.IsNullOrWhiteSpace(c)||c.Length>80) ||
            options.MaxMissing is < 0 or > 100 || options.DutyMaxMinutes is < 5 or > 240 ||
            options.MaxMinutes is < 5 or > 1440 || options.MaxCalories is < 1 or > 10000 ||
            options.MinProtein is < 0 or > 500 ||
            (options.SkipDates?.Length ?? 0) > 7 || (options.DutyDates?.Length ?? 0) > 7 ||
            (options.SkipDates ?? []).Concat(options.DutyDates ?? [])
                .Any(d => d < options.Start || d >= options.Start.AddDays(7)))
            return Results.BadRequest(new { message = "Check your weekly dates and meal filters." });
        try
        {
            var draft = await planner.DraftAsync(options, today, ct);
            return options.WithDetails ? Results.Ok(draft) : Results.Ok(draft.Slots);
        }
        catch (WeeklyDraftConflictException ex) { return Results.Conflict(new {message=ex.Message}); }
    }

    private static async Task<IResult> SaveWeek(WeeklyPlanSave request, NookDbContext db, RecipeDiscoveryCatalog catalog, CancellationToken ct)
    {
        if (!WeeklyMealPlanner.ValidWindow(request.Start, RecurringExpenseService.Today) ||
            request.Entries is null || request.Entries.Length is < 1 or > 28 ||
            request.Entries.Any(e => (e.ExternalId is null ? e.RecipeId <= 0 : e.RecipeId != 0 || string.IsNullOrWhiteSpace(e.ExternalId)) ||
                (e.ExternalId?.Length ?? 0) > 200 || e.Servings is < 1 or > 12 || !AllowedMealTypes.Contains(e.MealType) ||
                e.Date < request.Start || e.Date >= request.Start.AddDays(7)) ||
            request.Entries.Select(e => (e.Date, e.MealType)).Distinct().Count() != request.Entries.Length)
            return Results.BadRequest(new { message = "Invalid weekly plan selection." });
        var externalIds = request.Entries.Where(e => !string.IsNullOrWhiteSpace(e.ExternalId))
            .Select(e => e.ExternalId!).Distinct(StringComparer.Ordinal).ToArray();
        var online = new Dictionary<string, WebRecipe>(StringComparer.Ordinal);
        if (externalIds.Length > 0)
        {
            try
            {
                var discovery = await catalog.GetAsync("all",ct);
                online = discovery.Recipes.Where(r => r.CanPlan && externalIds.Contains(r.ExternalId,StringComparer.Ordinal))
                    .GroupBy(r=>r.ExternalId,StringComparer.Ordinal).ToDictionary(g=>g.Key,g=>g.First(),StringComparer.Ordinal);
            }
            catch (WebRecipeUnavailableException)
            { return Results.Conflict(new { message = "Online recipes are temporarily unavailable. Nothing was saved. Please try again." }); }
            if (request.Entries.Any(e => e.ExternalId is not null &&
                (!online.TryGetValue(e.ExternalId,out var w) || !w.Recipe.MealTypes.Contains(e.MealType,StringComparer.OrdinalIgnoreCase))))
                return Results.Conflict(new { message = "An online recipe changed or became unavailable. Regenerate the draft; nothing was saved." });
        }

        // Import selected full recipes and create plan entries in one transaction.
        // Never trust a browser-supplied recipe body, and never overwrite a meal.
        await using var tx = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, ct);
        var end = request.Start.AddDays(7);
        var existing = await db.MealPlanEntries.AsNoTracking()
            .Where(e => e.PlanDate >= request.Start && e.PlanDate < end).ToListAsync(ct);
        if (request.Entries.Any(e => existing.Any(p => p.PlanDate == e.Date &&
                p.MealType.Equals(e.MealType, StringComparison.OrdinalIgnoreCase))))
            return Results.Conflict(new { message = "The meal plan changed while you were reviewing. Generate a fresh draft; nothing was saved." });
        var ids = request.Entries.Where(e => e.ExternalId is null).Select(e => e.RecipeId).Distinct().ToArray();
        var recipes = await db.Recipes.AsNoTracking().Where(r => ids.Contains(r.RecipeId) && !r.IsArchived)
            .Include(r => r.RecipeRecipeTypes).ThenInclude(t => t.RecipeType).ToDictionaryAsync(r => r.RecipeId, ct);
        if (request.Entries.Any(e => e.ExternalId is null && (!recipes.TryGetValue(e.RecipeId, out var r) || !WeeklyMealPlanner.SupportsMeal(r, e.MealType))))
            return Results.Conflict(new { message = "A recipe is no longer available for a selected meal. Generate a fresh draft." });
        var imported = new Dictionary<string,Recipe>(StringComparer.Ordinal);
        try
        {
            if (online.Count > 0)
            {
                var knownNames = (await db.Recipes.AsNoTracking().Select(r=>r.Name).ToListAsync(ct))
                    .Select(RecipeCookingService.NormalizeName).ToHashSet();
                foreach (var web in online.Values)
                {
                    if (!knownNames.Add(RecipeCookingService.NormalizeName(web.Recipe.Name)))
                        return Results.Conflict(new { message = "A recipe with the same name already exists. Regenerate the draft; nothing was saved." });
                    var description = string.Join("\n\n", new[] { web.Recipe.Description,
                        $"Recipe data: {web.SourceName} — {web.SourceUrl} · {web.License} ({web.LicenseUrl}). Imported into Nook; source recipe: {web.ExternalId}. {web.Attribution}" }
                        .Where(x=>!string.IsNullOrWhiteSpace(x)));
                    var recipe = await RecipeEndpoints.BuildRecipeAsync(web.Recipe,db,description);
                    db.Recipes.Add(recipe);
                    imported[web.ExternalId]=recipe;
                }
                await db.SaveChangesAsync(ct);
            }
            var entries = request.Entries.Select(e => new MealPlanEntry
            {
                PlanDate = e.Date, MealType = e.MealType,
                RecipeId = e.ExternalId is null ? e.RecipeId : imported[e.ExternalId].RecipeId,
                Slot = 1, PlannedServings = e.Servings, CreatedDate = DateTime.UtcNow
            }).ToArray();
            db.MealPlanEntries.AddRange(entries);
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return Results.Ok(new { ids = entries.Select(e => e.MealPlanEntryId).ToArray(), imported = imported.Count });
        }
        catch (DbUpdateException)
        {
            return Results.Conflict(new { message = "The plan or recipe library changed while saving. Refresh and generate again; nothing was saved." });
        }
    }

        private static async Task<IResult> GetWeek(DateOnly start, NookDbContext db)
    {
        var end = start.AddDays(7);

        var entries = await db.MealPlanEntries
            .AsNoTracking()
            .Where(x => x.PlanDate >= start && x.PlanDate < end)
            .OrderBy(x => x.PlanDate)
            .ThenBy(x => x.MealType)
            .ThenBy(x => x.Slot)
            .Select(x => new MealPlanEntryResponse
            {
                Id = x.MealPlanEntryId,
                Date = x.PlanDate,
                MealType = x.MealType,
                PlannedServings = x.PlannedServings,
                IsCooked = db.CookedRecipes.Any(c => c.MealPlanEntryId == x.MealPlanEntryId && c.UndoneAtUtc == null),
                Recipe = new MealPlanRecipeResponse
                {
                    Id = x.Recipe.RecipeId,
                    Name = x.Recipe.Name,
                    ImageUrl = x.Recipe.ImageUrl,
                    TotalTimeMinutes = (x.Recipe.PrepTimeMinutes ?? 0) + (x.Recipe.CookTimeMinutes ?? 0),
                    Calories = x.Recipe.Calories,
                    ProteinGrams = x.Recipe.ProteinGrams
                }
            })
            .ToListAsync();

        return Results.Ok(entries);
    }


    /// <summary>
    /// Add one or two distinct dinner recipes in one atomic save.
    /// Other meals still have a capacity of one per date.
    /// </summary>
    private static async Task<IResult> AddEntriesBatch(
        AddMealPlanEntriesRequest request, NookDbContext db)
    {
        if (request.Date == default)
            return Results.BadRequest(new { message = "A valid date is required." });

        if (string.IsNullOrWhiteSpace(request.MealType) ||
            !AllowedMealTypes.Contains(request.MealType, StringComparer.OrdinalIgnoreCase))
            return Results.BadRequest(new { message = "Invalid meal type." });

        var mealType = AllowedMealTypes.First(type =>
            type.Equals(request.MealType, StringComparison.OrdinalIgnoreCase));
        var maxSlots = mealType == "Dinner" ? 2 : 1;
        var recipeIds = request.RecipeIds;

        if (recipeIds is null || recipeIds.Count == 0 || recipeIds.Count > maxSlots ||
            recipeIds.Any(id => id <= 0) || recipeIds.Distinct().Count() != recipeIds.Count)
            return Results.BadRequest(new {
                message = mealType == "Dinner"
                    ? "Choose one or two different dinner recipes."
                    : "Choose exactly one recipe for this meal."
            });

        var existing = await db.MealPlanEntries.AsNoTracking()
            .Where(x => x.PlanDate == request.Date && x.MealType == mealType)
            .Select(x => new { x.Slot, x.RecipeId })
            .ToListAsync();

        if (recipeIds.Any(id => existing.Any(item => item.RecipeId == id)))
            return Results.Conflict(new { message = "One of those recipes is already planned for this meal on that date." });

        var availableSlots = Enumerable.Range(1, maxSlots)
            .Where(slot => existing.All(item => item.Slot != slot))
            .Take(recipeIds.Count)
            .ToList();

        if (availableSlots.Count < recipeIds.Count)
            return Results.Conflict(new {
                message = mealType == "Dinner"
                    ? "This date already has two dinners. Remove one to add another."
                    : $"{mealType} is already planned for this date."
            });

        var activeRecipeIds = await db.Recipes.AsNoTracking()
            .Where(x => recipeIds.Contains(x.RecipeId) && !x.IsArchived)
            .Select(x => x.RecipeId)
            .ToListAsync();

        if (activeRecipeIds.Count != recipeIds.Count)
            return Results.NotFound(new { message = "One or more selected recipes could not be found." });

        var entries = recipeIds.Select((recipeId, index) => new MealPlanEntry
        {
            PlanDate = request.Date,
            MealType = mealType,
            RecipeId = recipeId,
            Slot = availableSlots[index],
            CreatedDate = DateTime.UtcNow
        }).ToList();

        db.MealPlanEntries.AddRange(entries);

        try
        {
            // SaveChanges uses a single transaction for all inserts: no half-planned dinners.
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            return Results.Conflict(new {
                message = "The database rejected these dinner slots. Please refresh and try again."
            });
        }

        return Results.Created("/api/meal-plan", new { ids = entries.Select(x => x.MealPlanEntryId).ToList() });
    }

    private static int FindAvailableSlot(string mealType, IReadOnlyCollection<int> occupiedSlots)
    {
        var maxSlots = mealType == "Dinner" ? 2 : 1;
        return Enumerable.Range(1, maxSlots).FirstOrDefault(slot => !occupiedSlots.Contains(slot));
    }

    private static async Task<IResult> AddEntry(AddMealPlanEntryRequest request, NookDbContext db)
    {
        if (request.Date == default)
            return Results.BadRequest(new { message = "A valid date is required." });

        if (!AllowedMealTypes.Contains(request.MealType, StringComparer.OrdinalIgnoreCase))
            return Results.BadRequest(new { message = "Invalid meal type." });

        var mealType = AllowedMealTypes.First(x =>
            x.Equals(request.MealType, StringComparison.OrdinalIgnoreCase));

        var recipeExists = await db.Recipes.AsNoTracking()
            .AnyAsync(x => x.RecipeId == request.RecipeId && !x.IsArchived);
        if (!recipeExists)
            return Results.NotFound(new { message = "Recipe not found." });

        var existing = await db.MealPlanEntries.AsNoTracking()
            .Where(x => x.PlanDate == request.Date && x.MealType == mealType)
            .Select(x => new { x.Slot, x.RecipeId })
            .ToListAsync();

        if (existing.Any(x => x.RecipeId == request.RecipeId))
            return Results.Conflict(new { message = "That recipe is already planned for this meal on this date." });

        var slot = FindAvailableSlot(mealType, existing.Select(x => x.Slot).ToArray());
        if (slot == 0)
            return Results.Conflict(new {
                message = mealType == "Dinner"
                    ? "Two dinners are already planned for this date."
                    : $"{mealType} is already planned for this date."
            });

        var entry = new MealPlanEntry
        {
            PlanDate = request.Date,
            MealType = mealType,
            RecipeId = request.RecipeId,
            Slot = slot,
            CreatedDate = DateTime.UtcNow
        };

        db.MealPlanEntries.Add(entry);
        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            // Unique (date, meal type, slot) index also protects concurrent requests.
            return Results.Conflict(new {
                message = "That meal slot was just taken. Refresh the plan and try again."
            });
        }

        return Results.Created(
            $"/api/meal-plan/{entry.MealPlanEntryId}",
            new CreateMealPlanEntryResponse { Id = entry.MealPlanEntryId });
    }

    private sealed record MoveMealPlanEntryRequest(DateOnly Date);

    private static async Task<IResult> MoveEntry(
        int id, MoveMealPlanEntryRequest request, NookDbContext db)
    {
        var entry = await db.MealPlanEntries.FindAsync(id);
        if (entry is null)
            return Results.NotFound(new { message = "Meal plan entry not found." });
        if (request.Date == default)
            return Results.BadRequest(new { message = "A valid destination date is required." });
        if (entry.PlanDate == request.Date)
            return Results.NoContent();

        var existing = await db.MealPlanEntries.AsNoTracking()
            .Where(x => x.MealPlanEntryId != id &&
                x.PlanDate == request.Date && x.MealType == entry.MealType)
            .Select(x => new { x.Slot, x.RecipeId })
            .ToListAsync();

        if (existing.Any(x => x.RecipeId == entry.RecipeId))
            return Results.Conflict(new { message = "That recipe is already planned for this meal on the destination date." });

        var slot = FindAvailableSlot(entry.MealType, existing.Select(x => x.Slot).ToArray());
        if (slot == 0)
            return Results.Conflict(new {
                message = entry.MealType == "Dinner"
                    ? "Two dinners are already planned for that date. Move or remove one first."
                    : $"{entry.MealType} is already planned for that day. Move it first."
            });

        entry.PlanDate = request.Date;
        entry.Slot = slot;
        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            return Results.Conflict(new {
                message = "That meal slot is no longer available. Refresh and try again."
            });
        }
        return Results.NoContent();
    }

    private static async Task<IResult> DeleteEntry(int id, NookDbContext db)
    {
        var entry = await db.MealPlanEntries.FindAsync(id);

        if (entry is null)
        {
            return Results.NotFound();
        }

        db.MealPlanEntries.Remove(entry);
        await db.SaveChangesAsync();

        return Results.NoContent();
    }
}