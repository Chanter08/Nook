import { Check, Search, UtensilsCrossed, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { PlannedMeal } from "@/types/mealPlan";
import type { RecipeSummary } from "@/types/recipe";
import MealSuggestions from "@/components/meals/MealSuggestions";
import { getRecipes } from "@/api/recipes";
import { addMealPlanEntries } from "@/api/mealPlan";
import { assetUrl } from "@/api/client";

interface AddMealPlanModalProps {
  date: Date;
  existingMeals: PlannedMeal[];
  onClose: () => void;
  onAdded: () => Promise<void>;
}

const mealTypes = ["Breakfast", "Lunch", "Dinner", "Snack"];

function getDateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function AddMealPlanModal({
  date,
  existingMeals,
  onClose,
  onAdded,
}: AddMealPlanModalProps) {
  const [recipes, setRecipes] = useState<RecipeSummary[]>([]);
  const [mealType, setMealType] = useState(() => {
    // Returning to a date with one dinner should offer the second dinner first.
    const dinnerCount = existingMeals.filter((meal) => meal.mealType === "Dinner").length;
    if (dinnerCount < 2) return "Dinner";
    return mealTypes.find((type) =>
      existingMeals.filter((meal) => meal.mealType === type).length < 1
    ) ?? "";
  });
  const [search, setSearch] = useState("");
  const [selectedRecipeIds, setSelectedRecipeIds] = useState<number[]>([]);
  const [loadingRecipes, setLoadingRecipes] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const usedMealTypes = existingMeals.map((meal) => meal.mealType);
  const availableMealTypes = mealTypes.filter(
    (type) => usedMealTypes.filter((used) => used === type).length < (type === "Dinner" ? 2 : 1),
  );
  const currentMealRecipes = existingMeals.filter((meal) => meal.mealType === mealType);
  const maxSlots = mealType === "Dinner" ? 2 : 1;
  const availableToSelect = Math.max(0, maxSlots - currentMealRecipes.length);

  function toggleRecipe(recipeId: number) {
    if (currentMealRecipes.some((meal) => meal.recipe.id === recipeId)) return;
    setSelectedRecipeIds((current) => {
      if (current.includes(recipeId)) return current.filter((id) => id !== recipeId);
      // Single-meal slots keep the familiar radio-style behaviour.
      if (availableToSelect === 1) return [recipeId];
      if (current.length >= availableToSelect) return current;
      return [...current, recipeId];
    });
  }

  useEffect(() => {
    async function loadRecipes() {
      try {
        const data = await getRecipes();
        setRecipes(data);
      } catch (error) {
        console.error(error);
        setError("Couldn't load recipes.");
      } finally {
        setLoadingRecipes(false);
      }
    }

    void loadRecipes();
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const filteredRecipes = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return recipes;

    return recipes.filter((recipe) =>
      [
        recipe.name,
        recipe.description ?? "",
        ...recipe.mealTypes,
        ...recipe.cuisines,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [recipes, search]);

  async function submit() {
    if (!mealType || selectedRecipeIds.length === 0 || saving) return;

    try {
      setSaving(true);
      setError(null);

      await addMealPlanEntries({
        date: getDateKey(date),
        mealType,
        recipeIds: selectedRecipeIds,
      });

      await onAdded();
      onClose();
    } catch (error) {
      console.error(error);
      setError(error instanceof Error ? error.message : "Couldn't add meal.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg overflow-hidden rounded-t-[2rem] bg-white shadow-2xl dark:bg-[#202521] dark:ring-1 dark:ring-white/[0.08] sm:rounded-3xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4 dark:border-white/[0.06]">
          <div>
            <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
              Add meal
            </h2>
            <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">
              {date.toLocaleDateString("en-GB", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </p>
          </div>

          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-stone-600 dark:bg-white/[0.06] dark:text-stone-300"
          >
            <X size={18} />
          </button>
        </div>

        <div className="max-h-[70dvh] overflow-y-auto px-5 py-5">
          {availableMealTypes.length === 0 ? (
            <div className="rounded-2xl bg-stone-100 p-5 text-center dark:bg-white/[0.045]">
              <p className="font-medium text-stone-800 dark:text-stone-200">
                This day is full
              </p>
              <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
                Breakfast, lunch, both dinners and snack are already planned.
              </p>
            </div>
          ) : (
            <>
              <div>
                <label
                  htmlFor="meal-plan-type"
                  className="text-sm font-medium text-stone-700 dark:text-stone-300"
                >
                  Meal
                </label>

                <select
                  id="meal-plan-type"
                  value={mealType}
                  onChange={(event) => {
                    setMealType(event.target.value);
                    setSelectedRecipeIds([]);
                  }}
                  className="mt-2 h-12 w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 text-sm text-stone-900 outline-none dark:border-white/[0.08] dark:bg-[#292e2a] dark:text-stone-100"
                >
                  {availableMealTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
                {mealType === "Dinner" && (
                  <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
                    {currentMealRecipes.length === 0
                      ? "Select up to 2 recipes for the same dinner."
                      : "1 dinner already planned. Select a second recipe."}
                  </p>
                )}
              </div>

              <MealSuggestions key={mealType + getDateKey(date)} date={date} mealType={mealType} onSelect={toggleRecipe} selectedIds={selectedRecipeIds} />

              <div className="mt-5">
                <label
                  htmlFor="meal-plan-search"
                  className="text-sm font-medium text-stone-700 dark:text-stone-300"
                >
                  {mealType === "Dinner" ? "Dinner recipes" : "Recipe"}
                  {mealType === "Dinner" && (
                    <span className="ml-2 text-xs font-normal text-emerald-700 dark:text-emerald-400">
                      {currentMealRecipes.length + selectedRecipeIds.length}/2 selected
                    </span>
                  )}
                </label>

                <div className="relative mt-2">
                  <Search
                    size={17}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-500 dark:text-stone-400"
                  />

                  <input
                    id="meal-plan-search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search recipes..."
                    className="h-12 w-full rounded-2xl border border-stone-200 bg-stone-50 pl-11 pr-4 text-sm text-stone-900 outline-none focus:border-emerald-700 dark:border-white/[0.08] dark:bg-white/[0.045] dark:text-stone-100 dark:focus:border-emerald-500"
                  />
                </div>
              </div>

              {mealType === "Dinner" && selectedRecipeIds.length > 0 && (
                <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900 dark:bg-emerald-400/10 dark:text-emerald-300">
                  <p className="font-semibold">Selected for dinner:</p>
                  <p className="mt-1">
                    {selectedRecipeIds.map((id) => recipes.find((recipe) => recipe.id === id)?.name).filter(Boolean).join(" + ")}
                  </p>
                </div>
              )}

              <div className="mt-4 space-y-2">
                {loadingRecipes ? (
                  <p className="py-6 text-center text-sm text-stone-500 dark:text-stone-400">
                    Loading recipes...
                  </p>
                ) : filteredRecipes.length === 0 ? (
                  <p className="py-6 text-center text-sm text-stone-500 dark:text-stone-400">
                    No matching recipes.
                  </p>
                ) : (
                  filteredRecipes.map((recipe) => {
                    const selected = selectedRecipeIds.includes(recipe.id);
                    const plannedForThisMeal = existingMeals.some(
                      (meal) => meal.mealType === mealType && meal.recipe.id === recipe.id,
                    );

                    return (
                      <button
                        key={recipe.id}
                        type="button"
                        onClick={() => toggleRecipe(recipe.id)}
                        aria-pressed={selected}
                        disabled={plannedForThisMeal}
                        className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${plannedForThisMeal ? "cursor-not-allowed opacity-45" : ""} ${selected ? "border-emerald-500 bg-emerald-50 dark:border-emerald-500/50 dark:bg-emerald-400/[0.08]" : "border-stone-200 hover:bg-stone-50 dark:border-white/[0.07] dark:hover:bg-white/[0.04]"}`}
                      >
                        {recipe.imageUrl ? (
                          <img
                            src={assetUrl(recipe.imageUrl) ?? undefined}
                            alt=""
                            className="h-14 w-14 shrink-0 rounded-xl object-cover"
                          />
                        ) : (
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-500 dark:bg-white/[0.05]">
                            <UtensilsCrossed size={18} />
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-stone-800 dark:text-stone-200">
                            {recipe.name}
                          </p>

                          {recipe.cuisines.length > 0 && (
                            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                              {recipe.cuisines.join(" · ")}
                            </p>
                          )}
                        </div>

                        <span
                          aria-hidden="true"
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 ${selected ? "border-emerald-700 bg-emerald-700 text-white dark:border-emerald-500 dark:bg-emerald-500" : "border-stone-300 dark:border-stone-600"}`}
                        >
                          {selected && <Check size={13} strokeWidth={3} />}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {mealType === "Dinner" && availableToSelect === 2 && selectedRecipeIds.length === 2 && (
                <p className="mt-3 text-sm text-emerald-700 dark:text-emerald-400">
                  Two dinner recipes selected. Tap either to change your selection.
                </p>
              )}
              {error && (
                <div className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-400/10 dark:text-red-300">
                  {error}
                </div>
              )}
            </>
          )}
        </div>

        {availableMealTypes.length > 0 && (
          <div className="border-t border-stone-100 p-4 dark:border-white/[0.06]">
            <button
              type="button"
              disabled={!mealType || selectedRecipeIds.length === 0 || saving}
              onClick={() => void submit()}
              className="flex h-12 w-full items-center justify-center rounded-2xl bg-emerald-900 text-sm font-medium text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-emerald-700 dark:hover:bg-emerald-600"
            >
              {saving ? "Adding..." : selectedRecipeIds.length > 1 ? "Add 2 dinners to plan" : "Add to plan"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default AddMealPlanModal;