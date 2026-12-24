import { CookingPot } from "lucide-react";
import { Link } from "react-router-dom";
import RecipePhoto from "@/components/recipe/RecipePhoto";
import { getMealContext, plannedMealUrl } from "@/lib/homeDashboard";
import type { PlannedMeal } from "@/types/mealPlan";

const button = "inline-flex min-h-11 items-center gap-2 rounded-full bg-emerald-900 px-5 text-sm font-medium text-white transition hover:bg-emerald-800 dark:bg-emerald-700 dark:hover:bg-emerald-600";

export default function NextMeal({ meals, loading, error }: { meals: PlannedMeal[]; loading: boolean; error: boolean }) {
  const meal = meals[0];
  return <section aria-label="Next meal" className="nook-meal-card rounded-3xl p-4 text-emerald-950 dark:text-emerald-100 sm:p-5">
    {loading ? <p className="text-sm">Loading your next meal…</p> : error ? <p className="text-sm">Couldn't load the meal plan.</p> : !meal ? <>
      <h2 className="text-xl font-semibold tracking-tight">Nothing planned yet</h2>
      <p className="mb-4 mt-1 text-sm text-emerald-900 dark:text-emerald-200">Pick something for the next few days.</p>
      <Link to="/meals?view=week" className={button}>Plan a meal</Link>
    </> : <>
      <p className="text-sm font-medium text-emerald-800 dark:text-emerald-200">{getMealContext(meal)}</p>
      <div className="mt-2 space-y-4">
        {meals.map(planned => {
          const facts = [planned.recipe.totalTimeMinutes ? planned.recipe.totalTimeMinutes + " min" : "", planned.plannedServings ? `${planned.plannedServings} ${planned.plannedServings === 1 ? "serving" : "servings"}` : ""].filter(Boolean).join(" · ");
          return <div key={planned.id}>
            <Link to={plannedMealUrl(planned)} className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <span className="block break-words text-xl font-semibold leading-snug tracking-tight">{planned.recipe.name}</span>
                {facts && <span className="mt-1 block text-sm text-emerald-900 dark:text-emerald-200">{facts}</span>}
              </span>
              <RecipePhoto id={planned.recipe.id} imageUrl={planned.recipe.imageUrl} mealType={planned.mealType} className="h-20 w-20 shrink-0 rounded-2xl" />
            </Link>
            <Link to={plannedMealUrl(planned) + "&start=1"} aria-label={"Start cooking " + planned.recipe.name} className={button + " mt-3"}><CookingPot size={17} aria-hidden="true" /> Start cooking</Link>
          </div>;
        })}
      </div>
    </>}
  </section>;
}
