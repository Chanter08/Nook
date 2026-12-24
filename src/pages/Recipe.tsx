import { formatDayTime } from "@/lib/dates";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, CalendarPlus, CookingPot, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { filterRecipes, getRecipeFilterQuery } from "@/lib/recipeFilters";
import AddIngredientsModal from "@/components/recipe/AddIngredientsModal";
import CookRecipeModal from "@/components/recipe/CookRecipeModal";
import CookingMode from "@/components/recipe/CookingMode";
import { getCookingHistory, undoCooking, type CookingRecord } from "@/api/cooking";
import RecipeCategoryEditor from "@/components/recipe/RecipeCategoryEditor";
import RecipeHero from "@/components/recipe/RecipeHero";
import RecipeIngredients from "@/components/recipe/RecipeIngredients";
import RecipeMethod from "@/components/recipe/RecipeMethod";
import RecipeNavigation from "@/components/recipe/RecipeNavigation";
import RecipeNutrition from "@/components/recipe/RecipeNutrition";
import RecipeStats from "@/components/recipe/RecipeStats";
import type { RecipeDetail, RecipeSummary } from "@/types/recipe";
import PlanRecipeModal from "@/components/recipe/PlanRecipeModal";
import { getRecipe, getRecipes, removeRecipe } from "@/api/recipes";
import { addRecipeIngredientsToShopping } from "@/api/shopping";

interface SwipeStart {
  x: number;
  y: number;
}

function RecipeView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const swipeStart = useRef<SwipeStart | null>(null);

  const [recipe, setRecipe] = useState<RecipeDetail | null>(null);
  const [recipes, setRecipes] = useState<RecipeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [shoppingPickerOpen, setShoppingPickerOpen] = useState(false);
  const [selectedIngredientIds, setSelectedIngredientIds] = useState<number[]>(
    [],
  );
  const [shoppingServings, setShoppingServings] = useState<number | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [addingToShopping, setAddingToShopping] = useState(false);
  const [addedToShopping, setAddedToShopping] = useState(false);
  const [shoppingError, setShoppingError] = useState<string | null>(null);

  const searchTerm = searchParams.get("q") ?? "";
  const selectedMealType = searchParams.get("mealType") ?? "All";
  const selectedCuisine = searchParams.get("cuisine") ?? "All";

  const [cookingMode, setCookingMode] = useState(searchParams.get("start") === "1");
  const requestedServings = Number(searchParams.get("servings"));
  const planServings = Number.isInteger(requestedServings)&&requestedServings>=1&&requestedServings<=12 ? requestedServings : undefined;
  const [guidedServings, setGuidedServings] = useState<number | undefined>(planServings);
  const [cookModalOpen, setCookModalOpen] = useState(searchParams.get("cook") === "1");
  const initialPlanEntry = Number(searchParams.get("mealPlanEntryId"));
  const [cookPlanEntryId] = useState<number | null>(
    Number.isInteger(initialPlanEntry) && initialPlanEntry > 0 ? initialPlanEntry : null,
  );
  const [cookingHistory, setCookingHistory] = useState<CookingRecord[]>([]);
  const [cookingError, setCookingError] = useState<string | null>(null);
  const [undoingId, setUndoingId] = useState<number | null>(null);
  const [cookedSuccessfully, setCookedSuccessfully] = useState(false);

  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [plannedSuccessfully, setPlannedSuccessfully] = useState(false);

  const recipeQuery = getRecipeFilterQuery({
    searchTerm,
    mealType: selectedMealType,
    cuisine: selectedCuisine,
  });

  const navigationRecipes = useMemo(
    () =>
      filterRecipes(recipes, {
        searchTerm,
        mealType: selectedMealType,
        cuisine: selectedCuisine,
      }),
    [recipes, searchTerm, selectedMealType, selectedCuisine],
  );

  const currentIndex = navigationRecipes.findIndex(
    (item) => item.id === recipe?.id,
  );
  const previousRecipe =
    currentIndex > 0 ? navigationRecipes[currentIndex - 1] : null;
  const nextRecipe =
    currentIndex >= 0 && currentIndex < navigationRecipes.length - 1
      ? navigationRecipes[currentIndex + 1]
      : null;

  useEffect(() => {
    async function loadRecipes() {
      try {
        const data = await getRecipes();
        setRecipes(data);
      } catch (error) {
        console.error("Recipe navigation error:", error);
      }
    }

    void loadRecipes();
  }, []);

  useEffect(() => {
    async function loadRecipe() {
      if (!id) return;

      try {
        setLoading(true);
        setError(false);

        const data = await getRecipe(id);
        setRecipe(data);
      } catch (error) {
        console.error("Recipe error:", error);
        setError(true);
      } finally {
        setLoading(false);
      }
    }

    void loadRecipe();
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    getCookingHistory(Number(id))
      .then((history) => { if (active) setCookingHistory(history); })
      .catch((cause: unknown) => {
        if (active) setCookingError(cause instanceof Error ? cause.message : "Could not load cooking history.");
      });
    return () => { active = false; };
  }, [id]);

  async function refreshCookingHistory() {
    if (!recipe) return;
    try {
      setCookingHistory(await getCookingHistory(recipe.id));
      setCookingError(null);
    } catch (cause) {
      setCookingError(cause instanceof Error ? cause.message : "Could not load cooking history.");
    }
  }

  async function undoRecord(recordId: number) {
    if (!window.confirm("Undo this cooking record and return its ingredients to pantry stock?")) return;
    try {
      setUndoingId(recordId);
      setCookingError(null);
      await undoCooking(recordId);
      await refreshCookingHistory();
    } catch (cause) {
      setCookingError(cause instanceof Error ? cause.message : "Could not undo this cooking record.");
    } finally {
      setUndoingId(null);
    }
  }

  function navigateToRecipe(target: RecipeSummary) {
    navigate(`/meals/${target.id}${recipeQuery}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleTouchStart(event: React.TouchEvent) {
    if (shoppingPickerOpen || cookModalOpen) return;

    const target = event.target as HTMLElement;

    if (target.closest("button, a, input, select, textarea")) {
      swipeStart.current = null;
      return;
    }

    const touch = event.touches[0];

    if (touch.clientX < 35 || touch.clientX > window.innerWidth - 35) {
      swipeStart.current = null;
      return;
    }

    swipeStart.current = {
      x: touch.clientX,
      y: touch.clientY,
    };
  }

  function handleTouchEnd(event: React.TouchEvent) {
    if (!swipeStart.current || shoppingPickerOpen || cookModalOpen) return;

    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - swipeStart.current.x;
    const deltaY = touch.clientY - swipeStart.current.y;

    swipeStart.current = null;

    const horizontalDistance = Math.abs(deltaX);
    const verticalDistance = Math.abs(deltaY);

    if (horizontalDistance < 80) return;
    if (horizontalDistance <= verticalDistance * 1.25) return;

    if (deltaX < 0 && nextRecipe) {
      navigateToRecipe(nextRecipe);
    }

    if (deltaX > 0 && previousRecipe) {
      navigateToRecipe(previousRecipe);
    }
  }

  function closeCookingMode() {
    setCookingMode(false);
    // Opened from Home with ?start=1: forget it, so a reload doesn't start cooking again.
    if (searchParams.has("start")) setSearchParams(current => { const next = new URLSearchParams(current); next.delete("start"); return next; }, { replace: true });
  }

  async function remove() {
    if (!recipe || removing) return;
    if (!window.confirm(`Remove ${recipe.name} from your recipes? Its cooking history is kept.`)) return;
    setRemoving(true);
    setRemoveError(null);
    try {
      await removeRecipe(recipe.id);
      navigate("/meals", { replace: true });
    } catch (cause) {
      setRemoveError(cause instanceof Error ? cause.message : "Couldn't remove this recipe.");
      setRemoving(false);
    }
  }

  function openShoppingPicker() {
    if (!recipe) return;

    setSelectedIngredientIds(
      recipe.ingredients.map((ingredient) => ingredient.id),
    );
    setShoppingServings(recipe.servings ? planServings ?? recipe.servings : null);
    setShoppingError(null);
    setShoppingPickerOpen(true);
  }

  function toggleIngredient(ingredientId: number) {
    setSelectedIngredientIds((current) =>
      current.includes(ingredientId)
        ? current.filter((id) => id !== ingredientId)
        : [...current, ingredientId],
    );
  }

  function toggleAllIngredients() {
    if (!recipe) return;

    setSelectedIngredientIds(
      selectedIngredientIds.length === recipe.ingredients.length
        ? []
        : recipe.ingredients.map((ingredient) => ingredient.id),
    );
  }

  async function addSelectedIngredientsToShopping() {
    if (!recipe || selectedIngredientIds.length === 0) return;

    try {
      setAddingToShopping(true);
      setShoppingError(null);

      await addRecipeIngredientsToShopping(recipe.id, selectedIngredientIds, shoppingServings ?? undefined);

      setShoppingPickerOpen(false);
      setAddedToShopping(true);
      window.setTimeout(() => setAddedToShopping(false), 2000);
    } catch (error) {
      console.error("Shopping error:", error);
      setShoppingError("Couldn't add the selected ingredients.");
    } finally {
      setAddingToShopping(false);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto min-h-dvh w-full max-w-4xl px-4 pb-28 pt-8 text-stone-900 dark:text-stone-100 sm:px-6">
        <p className="text-sm text-stone-500 dark:text-stone-400">
          Loading recipe...
        </p>
      </main>
    );
  }

  if (error || !recipe) {
    return (
      <main className="mx-auto min-h-dvh w-full max-w-4xl px-4 pb-28 pt-8 sm:px-6">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-6 flex items-center gap-2 text-sm font-medium text-stone-700 dark:text-stone-200"
        >
          <ArrowLeft size={18} />
          Back
        </button>

        <div className="rounded-3xl bg-stone-100 p-6 dark:bg-white/[0.05] dark:ring-1 dark:ring-white/[0.06]">
          <p className="font-medium text-stone-900 dark:text-stone-100">
            Couldn't load recipe
          </p>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Check that the Nook API is running.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main
      className="mx-auto min-h-dvh w-full max-w-4xl pb-28 text-stone-900 transition-colors dark:text-stone-100"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <RecipeHero
        name={recipe.name}
        imageUrl={recipe.imageUrl}
        onBack={() => navigate(-1)}
      />

      <div className="px-4 pt-6 sm:px-6">
        {recipe.mealTypes.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {recipe.mealTypes.map((type) => (
              <span
                key={type}
                className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300"
              >
                {type}
              </span>
            ))}
          </div>
        )}
        <RecipeCategoryEditor key={recipe.id} id={recipe.id} categories={recipe.mealTypes} onSaved={categories=>{
          setRecipe(old=>old&&old.id===recipe.id?{...old,mealTypes:categories}:old);
          setRecipes(old=>old.map(r=>r.id===recipe.id?{...r,mealTypes:categories}:r));
        }}/>


        <h1 className="text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100 sm:text-4xl">
          {recipe.name}
        </h1>

        {recipe.cuisines.length > 0 && (
          <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
            {recipe.cuisines.join(" · ")}
          </p>
        )}

        {recipe.description && (
          <p className="mt-5 max-w-2xl leading-relaxed text-stone-700 dark:text-stone-300">
            {recipe.description}
          </p>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setPlanModalOpen(true)}
            className="flex items-center gap-2 rounded-full bg-emerald-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-800 dark:bg-emerald-700 dark:hover:bg-emerald-600"
          >
            <CalendarPlus size={17} />
            {plannedSuccessfully ? "Planned ✓" : "Plan meal"}
          </button>
          <button type="button" onClick={() => setCookingMode(true)}
            className="flex items-center gap-2 rounded-full bg-emerald-900 px-4 py-2.5 text-sm font-medium text-white dark:bg-emerald-700">
            <CookingPot size={17} /> Start cooking
          </button>
          <button type="button" onClick={() => { setGuidedServings(planServings); setCookModalOpen(true); }}
            className="flex items-center gap-2 rounded-full bg-stone-100 px-4 py-2.5 text-sm font-medium text-stone-800 hover:bg-stone-200 dark:bg-white/10 dark:text-stone-100 dark:hover:bg-white/15">
            <CookingPot size={17} />
            {cookedSuccessfully ? "Cooked ✓" : "Mark as cooked"}
          </button>
        </div>
        <RecipeStats recipe={recipe} />
        <RecipeNutrition recipe={recipe} />

        <RecipeIngredients
          ingredients={recipe.ingredients}
          addingToShopping={addingToShopping}
          addedToShopping={addedToShopping}
          onAddToShopping={openShoppingPicker}
        />

        <RecipeMethod steps={recipe.steps} />

        <section className="mt-8 rounded-3xl border border-stone-200 p-5 dark:border-white/10">
          <h2 className="text-lg font-semibold">Cooking history</h2>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Only confirmed cooking deducts stock. Undo returns the recorded amounts.
          </p>
          {cookingError && <p role="alert" className="mt-3 text-sm text-red-600">{cookingError}</p>}
          {cookingHistory.length === 0 ? (
            <p className="mt-3 text-sm text-stone-500">No cooking records yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {cookingHistory.map((record) => (
                <div key={record.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-stone-50 p-3 dark:bg-white/5">
                  <div>
                    <p className="text-sm font-medium">
                      {formatDayTime(record.cookedAtUtc)} · {record.servings} servings
                    </p>
                    <p className="text-xs text-stone-500">
                      {record.undoneAtUtc ? "Undone" :
                        record.items.length
                          ? record.items.map((item) => `${item.quantity} ${item.unit ?? ""} ${item.ingredientName}`).join(" · ")
                          : "No pantry stock deducted"}
                    </p>
                  </div>
                  {!record.undoneAtUtc && (
                    <button type="button" disabled={undoingId !== null}
                      onClick={() => void undoRecord(record.id)}
                      className="flex items-center gap-1 rounded-full bg-white px-3 py-2 text-xs font-medium text-stone-800 shadow-sm disabled:opacity-40 dark:bg-white/10 dark:text-stone-100">
                      <RotateCcw size={13} />
                      {undoingId === record.id ? "Undoing..." : "Undo"}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="mt-8 flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => navigate(`/meals/${recipe.id}/edit`, { replace: true })}
            className="flex min-h-11 items-center gap-2 rounded-full bg-stone-100 px-4 text-sm font-medium text-stone-800 hover:bg-stone-200 dark:bg-white/10 dark:text-stone-100 dark:hover:bg-white/15">
            <Pencil size={16} /> Edit recipe
          </button>
          <button type="button" disabled={removing} onClick={() => void remove()}
            className="flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-40 dark:text-red-300 dark:hover:bg-red-400/10">
            <Trash2 size={16} /> {removing ? "Removing..." : "Remove recipe"}
          </button>
          {removeError && <p role="alert" className="w-full text-sm text-red-700 dark:text-red-300">{removeError}</p>}
        </section>

        <RecipeNavigation
          previousRecipe={previousRecipe}
          nextRecipe={nextRecipe}
          mealsUrl={`/meals${recipeQuery}`}
          onNavigate={navigateToRecipe}
        />
      </div>

      {cookingMode && <CookingMode key={recipe.id} recipe={recipe} initialServings={planServings} onClose={closeCookingMode}
        onFinish={servings => { setGuidedServings(servings); closeCookingMode(); setCookModalOpen(true); }} />}
      {cookModalOpen && (
        <CookRecipeModal recipeId={recipe.id}
          mealPlanEntryId={cookPlanEntryId}
          initialServings={guidedServings}
          onClose={() => setCookModalOpen(false)}
          onCooked={() => {
            setCookedSuccessfully(true);
            void refreshCookingHistory();
          }} />
      )}

      {planModalOpen && (
        <PlanRecipeModal
          recipeId={recipe.id}
          recipeName={recipe.name}
          onClose={() => setPlanModalOpen(false)}
          onPlanned={() => {
            setPlannedSuccessfully(true);
            window.setTimeout(() => setPlannedSuccessfully(false), 2000);
          }}
        />
      )}

      <AddIngredientsModal
        open={shoppingPickerOpen}
        ingredients={recipe.ingredients}
        selectedIds={selectedIngredientIds}
        baseServings={recipe.servings}
        servings={shoppingServings}
        onServingsChange={setShoppingServings}
        loading={addingToShopping}
        error={shoppingError}
        onClose={() => setShoppingPickerOpen(false)}
        onToggle={toggleIngredient}
        onToggleAll={toggleAllIngredients}
        onSubmit={() => void addSelectedIngredientsToShopping()}
      />
    </main>
  );
}

// Remount for each recipe. Swiping to the next one must not keep the previous recipe's
// planned meal, servings, open dialogs or "Cooked" state.
export default function RecipePage() {
  const { id } = useParams();
  return <RecipeView key={id} />;
}