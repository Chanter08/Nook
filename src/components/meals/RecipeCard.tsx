import { Link } from "react-router-dom";
import RecipePhoto from "@/components/recipe/RecipePhoto";
import type { RecipeSummary } from "@/types/recipe";

/** A compact row on phones; a photo card once there is room for several side by side. */
export default function RecipeCard({ recipe, query, planned }: { recipe: RecipeSummary; query?: string; planned?: string }) {
  const facts = [recipe.totalTimeMinutes > 0 && recipe.totalTimeMinutes + " min", recipe.calories !== null && recipe.calories + " kcal"].filter(Boolean).join(" · ");
  const tags = [...recipe.mealTypes, ...recipe.cuisines].join(" · ");
  return <Link to={`/meals/${recipe.id}${query ?? ""}`}
    className="group flex min-w-0 items-center gap-3 rounded-2xl p-2 transition hover:bg-stone-50 dark:hover:bg-white/[0.05] sm:h-full sm:flex-col sm:items-stretch sm:gap-0 sm:overflow-hidden sm:rounded-3xl sm:border sm:border-stone-200 sm:bg-white sm:p-0 sm:hover:shadow-md sm:dark:border-white/[0.07] sm:dark:bg-white/[0.045]">
    <RecipePhoto id={recipe.id} imageUrl={recipe.imageUrl} mealType={recipe.mealTypes[0]} className="h-18 w-18 shrink-0 rounded-2xl sm:h-36 sm:w-full sm:rounded-none" />
    <span className="min-w-0 flex-1 sm:p-4">
      <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-stone-900 dark:text-stone-100">{recipe.name}</span>
      {facts && <span className="mt-0.5 block text-sm text-stone-600 dark:text-stone-300">{facts}</span>}
      {(planned || tags) && <span className={"mt-0.5 block truncate text-xs " + (planned ? "font-medium text-emerald-800 dark:text-emerald-300" : "text-stone-500 dark:text-stone-400")}>{planned ?? tags}</span>}
    </span>
  </Link>;
}
