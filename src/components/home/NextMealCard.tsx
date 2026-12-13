import { Link } from "react-router-dom";
import { getMealContext, getMealQuestion } from "@/lib/homeDashboard";
import type { PlannedMeal } from "@/types/mealPlan";

interface NextMealCardProps {
  meals: PlannedMeal[];
  loading?: boolean;
  error?: boolean;
}

function NextMealCard({ meals, loading, error }: NextMealCardProps) {
  const meal = meals[0] ?? null;
  function scrollToMealPlan() {
    document.getElementById("meal-plan")?.scrollIntoView({
      behavior: "smooth"
    });
  }

  return (
    <section className="nook-meal-card rounded-3xl border border-emerald-100 px-5 py-5 text-emerald-950 dark:border-emerald-900 dark:text-emerald-100">
      {loading ? <p className="text-sm">Loading your next meal…</p> : error ? <p className="text-sm">Could not refresh the meal plan.</p> : meal ? (
        <>
          <p className="text-sm text-emerald-800 dark:text-emerald-200">{getMealContext(meal)}</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">{getMealQuestion(meal.mealType)}</h2>
          <div className="mt-2 space-y-2">
            {meals.map((planned) => (
              <Link key={planned.id} to={`/meals/${planned.recipe.id}${planned.plannedServings?`?mealPlanEntryId=${planned.id}&servings=${planned.plannedServings}`:""}`} className="block rounded-xl bg-white/75 px-3 py-2 text-sm font-medium text-emerald-950 hover:bg-white dark:bg-white/10 dark:text-emerald-100 dark:hover:bg-white/15">
                {planned.recipe.name}
              </Link>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-emerald-800 dark:text-emerald-200">Next up</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">Nothing planned yet</h2>
          <p className="mt-2 text-sm text-emerald-800 dark:text-emerald-200">Add a meal to your upcoming plan.</p>

          <button type="button" onClick={scrollToMealPlan} className="mt-5 inline-flex h-11 items-center rounded-full bg-emerald-900 px-5 text-sm font-medium text-white transition hover:bg-emerald-800">
            Plan a meal
          </button>
        </>
      )}
    </section>
  );
}

export default NextMealCard;