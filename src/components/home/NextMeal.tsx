import { CookingPot } from "lucide-react";
import { Link } from "react-router-dom";
import RecipePhoto from "@/components/recipe/RecipePhoto";
import { getMealContext, plannedMealUrl } from "@/lib/homeDashboard";
import type { PlannedMeal } from "@/types/mealPlan";

const button = "inline-flex min-h-11 items-center gap-2 rounded-full nook-primary px-5 text-sm font-semibold";

export default function NextMeal({ meals, loading, error }: { meals: PlannedMeal[]; loading: boolean; error: boolean }) {
  const meal = meals[0];
  return <section aria-label="Next meal" className="nook-card rounded-3xl p-4 sm:p-5">
    {loading ? <p className="text-sm">Loading your next meal…</p> : error ? <p className="text-sm">Couldn't load the meal plan.</p> : !meal ? <>
      <h2 className="text-xl font-semibold tracking-tight">Nothing planned yet</h2>
      <p className="mb-4 mt-1 text-sm text-stone-500 dark:text-stone-400">Pick something for the next few days.</p>
      <Link to="/meals?view=week" className={button}>Plan a meal</Link>
    </> : <>
      <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">{getMealContext(meal)}</p>
      <div className="mt-2 space-y-4">
        {meals.map(planned => {
          const facts = [planned.recipe.totalTimeMinutes ? planned.recipe.totalTimeMinutes + " min" : "", planned.plannedServings ? `${planned.plannedServings} ${planned.plannedServings === 1 ? "serving" : "servings"}` : ""].filter(Boolean).join(" · ");
          return <div key={planned.id}>
            <Link to={plannedMealUrl(planned)} className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <span className="block break-words text-xl font-semibold leading-snug tracking-tight">{planned.recipe.name}</span>
                {facts && <span className="mt-1 block text-sm text-stone-500 dark:text-stone-400">{facts}</span>}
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
