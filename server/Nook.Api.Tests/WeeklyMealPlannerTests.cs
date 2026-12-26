using Nook.Api.Models;
using Nook.Api.Services;

namespace Nook.Api.Tests;

public class WeeklyMealPlannerTests
{
    private static readonly DateOnly Start = new(2026, 12, 14);
    private static Recipe Recipe(int id, string name, int minutes = 20, int? calories = 500, decimal? protein = 30) => new()
    {
        RecipeId = id, Name = name, Servings = 2, PrepTimeMinutes = minutes, CookTimeMinutes = 0,
        Calories = calories, ProteinGrams = protein,
        RecipeRecipeTypes = [new RecipeRecipeType { RecipeType = new RecipeType { Name = "Dinner" } }],
        RecipeIngredients = [new RecipeIngredient { Ingredient = new Ingredient { Name = "Chicken" }, Quantity = 300, Unit = "g" }]
    };
    private static WeeklyPlanOptions Options(int missing = 0) => new(Start, ["Dinner"], [], [], MaxMissing: missing);
    private static PantryItem Stock(decimal amount) => new() { PantryItemId = 1, Name = "Chicken", Unit = "g", Quantity = amount };

    [Fact]
    public void WholeWeekCannotDoubleSpendPantryStock()
    {
        var stock = Stock(300);
        var slots = WeeklyMealPlanner.Build(Options(), [Recipe(1,"A"), Recipe(2,"B")], [stock], [], new HashSet<int>(), new HashSet<int>());
        Assert.Equal(7, slots.Length);
        Assert.Single(slots.Where(x => x.Status == "suggested"));
        Assert.Equal(6, slots.Count(x => x.Status == "unfilled"));
        Assert.Equal(300m, stock.Quantity);
    }

    [Fact]
    public void ExistingDinnerIsPreservedAndStockReserved()
    {
        var planned = new MealPlanEntry { MealPlanEntryId = 1, PlanDate = Start.AddDays(1), MealType = "Dinner", RecipeId = 1 };
        var slots = WeeklyMealPlanner.Build(Options(), [Recipe(1,"A"), Recipe(2,"B")], [Stock(300)], [planned], new HashSet<int>(), new HashSet<int>());
        Assert.Equal("existing", slots[1].Status);
        Assert.DoesNotContain(slots, x => x.Status == "suggested");
        // A cooked meal has already deducted its stock; don't reserve it again.
        var afterCooking = WeeklyMealPlanner.Build(Options(), [Recipe(1,"A"), Recipe(2,"B")], [Stock(300)], [planned], new HashSet<int>{1}, new HashSet<int>());
        Assert.Equal(2, Assert.Single(afterCooking.Where(x => x.Suggestion != null)).Suggestion!.RecipeId);
    }

    [Fact]
    public void DutyDayAndNutritionConstraintsAndSkippedDatesAreHonoured()
    {
        var options = Options(5) with { DutyDates = [Start], DutyMaxMinutes = 30,
            SkipDates = [Start.AddDays(1)], MaxCalories = 600, MinProtein = 25 };
        var slots = WeeklyMealPlanner.Build(options, [Recipe(1,"Slow",45), Recipe(2,"Quick",20), Recipe(3,"Unknown",20,null), Recipe(4,"Low protein",20,500,10)],
            [Stock(600)], [], new HashSet<int>(), new HashSet<int>());
        Assert.Equal(2, slots[0].Suggestion!.RecipeId);
        Assert.Equal("skipped", slots[1].Status);
        Assert.Equal(1, slots[2].Suggestion!.RecipeId);
        Assert.Equal(2, slots.Count(x => x.Status == "suggested"));
    }

    [Fact]
    public void RepeatsAreOptionalAndMissingIngredientsAreExplicit()
    {
        var recipes = new[] { Recipe(1,"A") };
        var slots = WeeklyMealPlanner.Build(Options(5), recipes, [], [], new HashSet<int>(), new HashSet<int>());
        Assert.Single(slots.Where(x => x.Suggestion != null));
        var repeat = WeeklyMealPlanner.Build(Options(5) with { AllowRepeats = true }, recipes, [], [], new HashSet<int>(), new HashSet<int>());
        Assert.All(repeat, x => Assert.Equal("Chicken", Assert.Single(x.Suggestion!.MissingIngredients)));
    }

    [Fact]
    public void ComponentsNeverBecomeAutomaticMealsEvenWithOldDinnerTag()
    {
        var dough = Recipe(1, "Pizza dough");
        dough.RecipeRecipeTypes.Add(new RecipeRecipeType { RecipeType = new RecipeType { Name = "Dough" } });
        var bread = Recipe(2, "Bread");
        bread.RecipeRecipeTypes.Add(new RecipeRecipeType { RecipeType = new RecipeType { Name = "Bread" } });
        var archived = Recipe(3, "Old dough");
        archived.IsArchived = true;
        var main = Recipe(4, "Chicken dinner");
        var slots = WeeklyMealPlanner.Build(Options(5), [dough,bread,archived,main], [Stock(1200)], [], new HashSet<int>(), new HashSet<int>());
        Assert.Equal(4, Assert.Single(slots.Where(x => x.Suggestion != null)).Suggestion!.RecipeId);
        Assert.Equal(new[] {"Side"}, RecipeCategories.FromExternal("side"));
        Assert.Equal(new[] {"Dough"}, RecipeCategories.FromExternal("pizza dough"));
        Assert.Equal(new[] {"Dessert"}, RecipeCategories.FromExternal("dessert"));
        Assert.Equal(new[] {"Coffee"}, RecipeCategories.FromExternal("coffee"));
        Assert.True(RecipeCategories.IsComponent(["Coffee"]));
    }

    [Fact]
    public void PantryShortRibsBeatRecipesWithNoMainIngredientAvailable()
    {
        var shortRib = Recipe(1, "Braised beef short ribs", 180);
        shortRib.RecipeIngredients = [new RecipeIngredient { Ingredient = new Ingredient { Name = "Beef short ribs" }, Quantity = 500, Unit = "g" },
            new RecipeIngredient { Ingredient = new Ingredient { Name = "Carrots" }, Quantity = 100, Unit = "g" }];
        var pantry = new[] { new PantryItem { PantryItemId = 1, Name = "Short rib", Quantity = 500, Unit = "g" }};
        var slots = WeeklyMealPlanner.Build(Options(0) with { PreferMissingLimit = true }, [shortRib, Recipe(2,"Quick chicken")], pantry, [], new HashSet<int>(), new HashSet<int>());
        Assert.Equal(1, slots[0].Suggestion!.RecipeId);
        Assert.Equal("Short rib", Assert.Single(slots[0].Suggestion!.MatchedMainIngredients!));
        Assert.Equal("Carrots", Assert.Single(slots[0].Suggestion!.MissingIngredients));
        Assert.Equal(100, slots[0].Suggestion!.MainIngredientCoverage);
    }

    [Fact]
    public void TagliataSubstitutionIsNotMisrepresentedAsVerifiedStock()
    {
        var recipe = Recipe(1, "Beef Tagliata with Crispy Baby Potatoes");
        recipe.RecipeIngredients = [new RecipeIngredient { Ingredient = new Ingredient { Name = "Sirloin steak" }, Quantity = 400, Unit = "g" }];
        var stock = new[] { new PantryItem { PantryItemId = 1, Name = "Tagliata", Quantity = 400, Unit = "g" }};
        var balance = new Dictionary<int, decimal> { [1] = 400 };
        var match = MealSuggestionService.Evaluate(recipe, stock, balance, Start);
        Assert.Equal(0, match.AvailablePercent);
        Assert.Single(match.PossibleSubstitutions!);
        Assert.Equal("Sirloin steak", Assert.Single(match.UnverifiedIngredients));
        Assert.Equal(0m, balance[1]);
        Assert.Equal(400m, stock[0].Quantity);
        Assert.NotEmpty(match.MatchedMainIngredients!);
    }

    [Fact]
    public void PreviousDraftRecipesAreDisfavouredOnRegeneration()
    {
        var options = Options(5) with { PreviousRecipeNames = ["Chicken A"] };
        var slots = WeeklyMealPlanner.Build(options, [Recipe(1,"Chicken A"), Recipe(2,"Chicken B")], [Stock(600)], [], new HashSet<int>(), new HashSet<int>());
        Assert.Equal(2, slots[0].Suggestion!.RecipeId);
    }

    [Fact]
    public void LicensedOnlineCandidateUsesSamePantryEvaluationAndCarriesAttribution()
    {
        using var doc = System.Text.Json.JsonDocument.Parse("""
        {"license":"CC BY-SA 4.0","recipes":[{"slug":"short-rib","name":{"en":"Braised short ribs"},"category":"main","baseServings":2,"prepMinutes":15,"cookMinutes":180,"ingredients":[{"name":{"en":"Beef short ribs"},"quantity":500,"unit":"g"}],"steps":[{"text":{"en":"Braise until tender."}}]}]}
        """);
        var web=Assert.Single(WebRecipeCatalog.Parse(doc.RootElement));
        Assert.True(web.CanPlan);
        Assert.False((web with { CanImport = false }).CanPlan);
        var candidate=web.ToCandidate();
        candidate.RecipeId=-1;
        var pantry=new[] { new PantryItem { PantryItemId=1, Name="Short rib",Quantity=500,Unit="g" } };
        var slots=WeeklyMealPlanner.Build(Options(0), [candidate], pantry, [], new HashSet<int>(), new HashSet<int>(),new Dictionary<int,WebRecipe>{{-1,web}});
        var suggestion=Assert.Single(slots.Where(x=>x.Suggestion!=null)).Suggestion!;
        Assert.Equal(0,suggestion.RecipeId);
        Assert.Equal(web.ExternalId,suggestion.WebRecipe!.ExternalId);
        Assert.Equal(100,suggestion.AvailablePercent);
    }

    [Fact]
    public void ChickpeasDoNotCountAsPrimaryIngredientOfMuttonStew()
    {
        var stew=Recipe(1,"Mutton stew",145);
        stew.RecipeIngredients = [new RecipeIngredient { Ingredient=new Ingredient{Name="Mutton on the bone"},Quantity=400,Unit="g" },
            new RecipeIngredient { Ingredient=new Ingredient{Name="Chickpeas"},Quantity=100,Unit="g" }];
        var pantry=new[] { new PantryItem{PantryItemId=1,Name="Chickpeas",Quantity=400,Unit="g"} };
        var match=MealSuggestionService.Evaluate(stew,pantry,new Dictionary<int,decimal>{{1,400}},Start);
        Assert.Equal(0,match.MainIngredientCoverage);
        Assert.Empty(match.MatchedMainIngredients!);
        Assert.Equal(50,match.AvailablePercent);
        Assert.Contains("Mutton on the bone",match.MissingIngredients);
        var curry=Recipe(2,"Chickpea curry",30);
        curry.RecipeIngredients=[new RecipeIngredient{Ingredient=new Ingredient{Name="Chickpeas"},Quantity=200,Unit="g"}];
        var slots=WeeklyMealPlanner.Build(Options(5),[stew,curry],pantry,[],new HashSet<int>(),new HashSet<int>());
        Assert.Equal(2,slots[0].Suggestion!.RecipeId);
    }

    [Fact]
    public void PortionsScalePantryReservationsWithoutChangingBaseRecipe()
    {
        var recipe=Recipe(1,"Family chicken");
        recipe.Servings=6;
        recipe.RecipeIngredients.Single().Quantity=900;
        var pantry=new[]{Stock(600)};
        var match=MealSuggestionService.Evaluate(recipe,pantry,new Dictionary<int,decimal>{{1,600}},Start,plannedServings:2);
        Assert.Equal(100,match.AvailablePercent);
        Assert.Equal(2,match.Servings);
        Assert.Equal(900m,recipe.RecipeIngredients.Single().Quantity);
        var existing=new MealPlanEntry{MealPlanEntryId=1,RecipeId=1,PlanDate=Start,MealType="Dinner",PlannedServings=2};
        var slots=WeeklyMealPlanner.Build(Options() with {Servings=2},[recipe,Recipe(2,"Chicken second")],pantry,[existing],new HashSet<int>(),new HashSet<int>());
        Assert.Equal(2,Assert.Single(slots.Where(x=>x.Suggestion!=null)).Suggestion!.RecipeId);
        Assert.Equal(600m,pantry[0].Quantity);
    }

    [Fact]
    public void FamiliarModeUsesPreferredCuisineAndSavedRecipes()
    {
        var familiar=EverydayRecipeProvider.Recipes.First(r=>r.ExternalId=="everyday:teriyaki-chicken");
        var unknown=familiar with {ExternalId="test:unknown"};
        var first=familiar.ToCandidate(); first.RecipeId=-1;
        var second=unknown.ToCandidate(); second.RecipeId=-2; second.Name="Unknown dish"; second.RecipeCuisines.Clear();
        var pool=new Dictionary<int,WebRecipe>{{-1,familiar},{-2,unknown}};
        var options=Options(100) with {DiscoveryLevel="familiar",PreferredCuisines=["Japanese"],Servings=2};
        var slots=WeeklyMealPlanner.Build(options,[first,second],[],[],new HashSet<int>(),new HashSet<int>(),pool);
        Assert.Equal(familiar.ExternalId,Assert.Single(slots.Where(x=>x.Suggestion!=null)).Suggestion!.WebRecipe!.ExternalId);
        Assert.DoesNotContain(WeeklyMealPlanner.Build(options with {PreferredCuisines=["Italian"]},[first,second],[],[],new HashSet<int>(),new HashSet<int>(),pool),s=>s.Suggestion!=null);
        Assert.Equal(2,WeeklyMealPlanner.Build(options with {DiscoveryLevel="adventurous"},[first,second],[],[],new HashSet<int>(),new HashSet<int>(),pool).Count(s=>s.Suggestion!=null));
    }

    [Fact]
    public void EverydayCatalogueHasCompleteTwoServingRecipes()
    {
        Assert.Equal(20,EverydayRecipeProvider.Recipes.Count);
        Assert.Equal(20,EverydayRecipeProvider.Recipes.Select(x=>x.ExternalId).Distinct().Count());
        Assert.All(EverydayRecipeProvider.Recipes,r=>{
            Assert.True(r.CanPlan);
            Assert.Equal(2,r.Recipe.Servings);
            Assert.NotEmpty(r.Recipe.Cuisines);
            Assert.All(r.Recipe.Ingredients,i=>Assert.True(i.Quantity>0));
            Assert.Null(r.Recipe.Calories);
        });
    }

    [Fact]
    public void RegenerationReservesKeptMealsBeforeReplacingEarlierSlots()
    {
        var kept = Recipe(1,"Accepted chicken");
        var alternative = Recipe(2,"Alternative chicken");
        var stock = Stock(300);
        var options = Options() with { KeepMeals = [new(Start.AddDays(4),"Dinner",1,Servings:2)] };
        var slots = WeeklyMealPlanner.Build(options,[kept,alternative],[stock],[],new HashSet<int>(),new HashSet<int>());
        Assert.Equal(1,slots[4].Suggestion!.RecipeId);
        Assert.Equal(100,slots[4].Suggestion!.AvailablePercent);
        Assert.Single(slots.Where(x=>x.Suggestion!=null));
        Assert.Equal(300m,stock.Quantity);
    }

    [Fact]
    public void RegenerationKeepsAcceptedMealAndExcludesAllRejectedNames()
    {
        var options = Options(5) with {
            KeepMeals = [new(Start.AddDays(2),"Dinner",1,Servings:2)],
            RejectedRecipeNames = ["Chicken B","CHICKEN C"]
        };
        var recipes = new[]{Recipe(1,"Chicken A"),Recipe(2,"Chicken B"),Recipe(3,"Chicken C"),Recipe(4,"Chicken D")};
        var slots=WeeklyMealPlanner.Build(options,recipes,[Stock(1200)],[],new HashSet<int>(),new HashSet<int>());
        Assert.Equal(1,slots[2].Suggestion!.RecipeId);
        Assert.Equal(4,slots[0].Suggestion!.RecipeId);
        Assert.DoesNotContain(slots,x=>x.Suggestion?.RecipeId is 2 or 3);
        Assert.Equal(2,slots.Count(x=>x.Suggestion!=null));
        // Explicit full regeneration clears the rejection list.
        var reset=WeeklyMealPlanner.Build(options with {KeepMeals=[],RejectedRecipeNames=[]},recipes,[Stock(1200)],[],new HashSet<int>(),new HashSet<int>());
        Assert.Equal(4,reset.Count(x=>x.Suggestion!=null));
    }

    [Fact]
    public void KeptOnlineRecipeUsesStableExternalIdAndOriginalServings()
    {
        var web=EverydayRecipeProvider.Recipes.First(r=>r.ExternalId=="everyday:teriyaki-chicken");
        var candidate=web.ToCandidate();candidate.RecipeId=-99;
        var options=Options(100) with {IncludeOnline=true,Servings=2,KeepMeals=[new(Start.AddDays(3),"Dinner",0,web.ExternalId,3)]};
        var slots=WeeklyMealPlanner.Build(options,[candidate],[],[],new HashSet<int>(),new HashSet<int>(),new Dictionary<int,WebRecipe>{{-99,web}});
        var kept=Assert.Single(slots.Where(x=>x.Suggestion!=null));
        Assert.Equal(Start.AddDays(3),kept.Date);
        Assert.Equal(web.ExternalId,kept.Suggestion!.WebRecipe!.ExternalId);
        Assert.Equal(3,kept.Suggestion.Servings);
        Assert.Throws<WeeklyDraftConflictException>(()=>WeeklyMealPlanner.Build(options,[],[],[],new HashSet<int>(),new HashSet<int>()));
    }

    [Fact]
    public void ConcurrentSavedMealCannotSilentlyReplaceAcceptedDraft()
    {
        var options=Options(5) with {KeepMeals=[new(Start,"Dinner",1)]};
        var existing=new MealPlanEntry{MealPlanEntryId=1,PlanDate=Start,MealType="Dinner",RecipeId=2};
        Assert.Throws<WeeklyDraftConflictException>(()=>WeeklyMealPlanner.Build(options,[Recipe(1,"A"),Recipe(2,"B")],[Stock(600)],[existing],new HashSet<int>(),new HashSet<int>()));
    }
}
