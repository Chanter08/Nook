import { Link } from "react-router-dom";
import { localDate } from "@/api/household";
import { eventCoversDate, getCalendarEventDateKey } from "@/lib/calendarEvents";
import { useFitness } from "@/hooks/useFitness";
import { sessionOn } from "@/lib/fitness";
import { sessions } from "@/lib/fitnessPlan";
import { getEventTime } from "@/lib/homeDashboard";
import type { CalendarEvent } from "@/types/calendar";
import type { PlannedMeal } from "@/types/mealPlan";

const more = "inline-flex min-h-11 items-center text-sm font-medium text-emerald-800 dark:text-emerald-300";

/** Tomorrow and the two days after it: what is on, and what there is to eat. */
export default function NextDays({ events, meals, calendarLoading, calendarError, mealsLoading, mealsError }: {
  events: CalendarEvent[]; meals: PlannedMeal[]; calendarLoading: boolean; calendarError: boolean; mealsLoading: boolean; mealsError: boolean;
}) {
  // Also sends workouts logged offline while Home is open.
  const { log: fitness } = useFitness();
  const days = [1, 2, 3].map(offset => { const day = new Date(); day.setHours(12, 0, 0, 0); day.setDate(day.getDate() + offset); return day; });
  return <section className="nook-panel rounded-3xl px-4 pb-2 pt-3 sm:px-5">
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">Next few days</h2>
      <div className="flex gap-4"><Link to="/plans" className={more}>Calendar</Link><Link to="/meals?view=week" className={more}>Meal plan</Link></div>
    </div>
    {(calendarError || mealsError) && <p role="status" className="text-xs text-amber-700 dark:text-amber-300">Couldn't load the {[calendarError && "calendar", mealsError && "meal plan"].filter(Boolean).join(" and ")}.</p>}
    <ul className="divide-y divide-line">
      {days.map((day, index) => {
        const key = localDate(day);
        const on = events.filter(event => eventCoversDate(event, key));
        const eat = meals.filter(meal => meal.date === key);
        const session = fitness ? sessionOn(fitness, key) : "rest";
        return <li key={key} className="flex gap-3 py-3">
          <p className="w-16 shrink-0 text-sm"><span className="block font-medium">{index === 0 ? "Tomorrow" : day.toLocaleDateString("en-GB", { weekday: "short" })}</span>
            <span className="text-xs text-stone-500 dark:text-stone-400">{day.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span></p>
          <div className="min-w-0 flex-1 text-sm">
            {on.map(event => <p key={event.id + event.start} className="break-words font-medium">{event.title}
              {!event.allDay && getCalendarEventDateKey(event) === key && <span className="font-normal text-stone-500 dark:text-stone-400"> · {getEventTime(event)}</span>}</p>)}
            {session !== "rest" && <p className="font-medium">{sessions[session].name}</p>}
            {eat.map(meal => <p key={meal.id} className="break-words text-stone-600 dark:text-stone-300">{meal.mealType}: {meal.recipe.name}</p>)}
            {!eat.length && !mealsLoading && !mealsError && <Link to="/meals?view=week" className="inline-flex min-h-8 items-center text-emerald-800 dark:text-emerald-300">Plan a meal</Link>}
            {!on.length && !eat.length && (calendarLoading || mealsLoading) && <p className="text-stone-500 dark:text-stone-400">Loading…</p>}
          </div>
        </li>;
      })}
    </ul>
  </section>;
}
