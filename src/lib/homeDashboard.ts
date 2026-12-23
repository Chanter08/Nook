import type { CalendarEvent } from "@/types/calendar";
import type { PlannedMeal } from "@/types/mealPlan";

export function getPlanStart() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

export function getGreeting() {
  const hour = new Date().getHours();

  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";

  return "Good evening";
}

const mealHours: Record<string, number> = {
  Breakfast: 8,
  Lunch: 13,
  Snack: 16,
  Dinner: 19,
};

function getMealDateTime(meal: PlannedMeal) {
  const [year, month, day] = meal.date.split("-").map(Number);
  const hour = mealHours[meal.mealType] ?? 12;

  return new Date(year, month - 1, day, hour);
}

/** A meal stays next for a few hours after its usual time, until it is marked as cooked. */
export function getNextMeal(meals: PlannedMeal[], now = new Date()) {
  const cutoff = now.getTime() - 3 * 60 * 60 * 1000;
  return (
    [...meals]
      .filter((meal) => !meal.isCooked && getMealDateTime(meal).getTime() >= cutoff)
      .sort(
        (a, b) => getMealDateTime(a).getTime() - getMealDateTime(b).getTime(),
      )[0] ?? null
  );
}

export function plannedMealUrl(meal: PlannedMeal) {
  return `/meals/${meal.recipe.id}?mealPlanEntryId=${meal.id}${meal.plannedServings ? `&servings=${meal.plannedServings}` : ""}`;
}

export function getNextMeals(meals: PlannedMeal[], now = new Date()) {
  const next = getNextMeal(meals, now);
  if (!next) return [];
  // All recipes for the same upcoming meal, including both dinners.
  return meals.filter((meal) => !meal.isCooked && meal.date === next.date && meal.mealType === next.mealType);
}

export function getMealContext(meal: PlannedMeal) {
  const mealDate = getMealDateTime(meal);
  const today = new Date();

  if (mealDate.toDateString() === today.toDateString()) {
    if (meal.mealType === "Breakfast") return "This morning";
    if (meal.mealType === "Lunch") return "Today";
    if (meal.mealType === "Dinner") return "Tonight";

    return "Next up";
  }

  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  if (mealDate.toDateString() === tomorrow.toDateString()) {
    return `Tomorrow · ${meal.mealType}`;
  }

  return mealDate.toLocaleDateString("en-GB", {
    weekday: "long",
  });
}

export function getEventTime(event: CalendarEvent) {
  if (event.allDay) return "All day";

  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(event.start));
}

/** "Planned tonight" or "Planned Fri" for each recipe that is still to be cooked. */
export function describePlannedDays(meals: PlannedMeal[], today: string) {
  const result = new Map<number, string>();
  for (const meal of [...meals].sort((a, b) => a.date.localeCompare(b.date))) {
    if (meal.isCooked || meal.date < today || result.has(meal.recipe.id)) continue;
    const day = new Date(meal.date + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short" });
    result.set(meal.recipe.id, meal.date !== today ? "Planned " + day : meal.mealType === "Dinner" ? "Planned tonight" : "Planned today");
  }
  return result;
}
