import { ChefHat, Clock, Flame, UsersRound } from "lucide-react";

interface RecipeStatsData {
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  servings: number | null;
  calories: number | null;
  totalTimeMinutes?: number | null;
}

interface RecipeStatsProps {
  recipe: RecipeStatsData;
}

function RecipeStats({ recipe }: RecipeStatsProps) {
  const calculatedTotal =
    (recipe.prepTimeMinutes ?? 0) + (recipe.cookTimeMinutes ?? 0);

  const totalTime =
    recipe.totalTimeMinutes ?? calculatedTotal;

  const cardClass = "min-w-0";
  const iconClass = "mb-2 text-emerald-800 dark:text-emerald-400";

  return (
    <section className="nook-card mt-7 grid grid-cols-2 gap-x-4 gap-y-5 p-5 sm:grid-cols-4">
      {totalTime > 0 && (
        <div className={cardClass}>
          <Clock size={19} className={iconClass} />
          <p className="text-xs text-stone-500 dark:text-stone-400">Total time</p>
          <p className="mt-1 font-semibold text-stone-900 dark:text-stone-100">{totalTime} min</p>
        </div>
      )}

      {recipe.servings !== null && (
        <div className={cardClass}>
          <UsersRound size={19} className={iconClass} />
          <p className="text-xs text-stone-500 dark:text-stone-400">Servings</p>
          <p className="mt-1 font-semibold text-stone-900 dark:text-stone-100">{recipe.servings}</p>
        </div>
      )}

      {recipe.calories !== null && (
        <div className={cardClass}>
          <Flame size={19} className={iconClass} />
          <p className="text-xs text-stone-500 dark:text-stone-400">Calories</p>
          <p className="mt-1 font-semibold text-stone-900 dark:text-stone-100">{recipe.calories} kcal</p>
        </div>
      )}

      <div className={cardClass}>
        <ChefHat size={19} className={iconClass} />
        <p className="text-xs text-stone-500 dark:text-stone-400">Prep / Cook</p>
        <p className="mt-1 font-semibold text-stone-900 dark:text-stone-100">
          {recipe.prepTimeMinutes ?? "—"} / {recipe.cookTimeMinutes ?? "—"} min
        </p>
      </div>
    </section>
  );
}

export default RecipeStats;