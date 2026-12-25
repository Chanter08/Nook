interface RecipeNutritionData {
  proteinGrams: number | null;
  carbohydrateGrams: number | null;
  fatGrams: number | null;
}

interface RecipeNutritionProps {
  recipe: RecipeNutritionData;
}

function RecipeNutrition({ recipe }: RecipeNutritionProps) {
  const hasNutrition =
    recipe.proteinGrams !== null ||
    recipe.carbohydrateGrams !== null ||
    recipe.fatGrams !== null;

  if (!hasNutrition) return null;

  const cardClass = "min-w-0 px-4 first:pl-0";

  return (
    <section className="mt-9">
      <h2 className="text-xl font-semibold text-stone-900 dark:text-stone-100">Nutrition</h2>
      <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">Per serving</p>

      <div className="nook-card mt-4 grid grid-cols-3 divide-x divide-line p-5">
        <div className={cardClass}>
          <p className="text-xs text-stone-500 dark:text-stone-400">Protein</p>
          <p className="mt-1 text-lg font-semibold text-stone-900 dark:text-stone-100">{recipe.proteinGrams ?? "—"}g</p>
        </div>

        <div className={cardClass}>
          <p className="text-xs text-stone-500 dark:text-stone-400">Carbs</p>
          <p className="mt-1 text-lg font-semibold text-stone-900 dark:text-stone-100">{recipe.carbohydrateGrams ?? "—"}g</p>
        </div>

        <div className={cardClass}>
          <p className="text-xs text-stone-500 dark:text-stone-400">Fat</p>
          <p className="mt-1 text-lg font-semibold text-stone-900 dark:text-stone-100">{recipe.fatGrams ?? "—"}g</p>
        </div>
      </div>
    </section>
  );
}

export default RecipeNutrition;