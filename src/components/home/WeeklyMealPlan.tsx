import { Link } from "react-router-dom";
import type { PlannedMeal } from "@/types/mealPlan";
import RecipePhoto from "@/components/recipe/RecipePhoto";
import {
  BriefcaseBusiness,
  CalendarDays,
  Check,
  Dumbbell,
  Plus,
  Trash2,
  GripVertical,
  UtensilsCrossed,
} from "lucide-react";
import { useState } from "react";
import AutoWeeklyPlanner from "@/components/home/AutoWeeklyPlanner";
import AddMealPlanModal from "@/components/home/AddMealPlanModal";
import { useFitness } from "@/hooks/useFitness";
import { dayOf, sessionOn } from "@/lib/fitness";
import { sessions } from "@/lib/fitnessPlan";
import type { WeeklyMealPlanProps } from "@/types/weeklyMealPlan";
import {
  eventCoversDate,
  getMealPlanningEventKind,
} from "@/lib/calendarEvents";

import { wasteSchedule, wasteTypes } from "@/lib/wasteSchedule";

const mealTypeOrder = ["Breakfast", "Lunch", "Dinner", "Snack"];

function getDateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function sortMeals(meals: PlannedMeal[]) {
  return [...meals].sort((a, b) => {
    const aIndex = mealTypeOrder.indexOf(a.mealType);
    const bIndex = mealTypeOrder.indexOf(b.mealType);

    const aOrder = aIndex === -1 ? mealTypeOrder.length : aIndex;
    const bOrder = bIndex === -1 ? mealTypeOrder.length : bIndex;

    return aOrder - bOrder || a.mealType.localeCompare(b.mealType);
  });
}

function WeeklyMealPlan({
  startDate,
  onWeekChange,
  onAutoSaved,
  meals,
  events,
  loading,
  error,
  actionError,
  onRefresh,
  onRemove,
  removingIds,
  movingIds,
  onMove,
  moveError,
}: WeeklyMealPlanProps) {
  const [addingDate, setAddingDate] = useState<Date | null>(null);
  const [draggedMealId, setDraggedMealId] = useState<number | null>(null);
  const [dropDate, setDropDate] = useState<string | null>(null);
  const todayKey = getDateKey(new Date());
  const { log: fitness } = useFitness();

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(startDate);
    date.setDate(date.getDate() + index);
    return date;
  });

  return (
    <section id="meal-plan" className="mt-5 min-w-0 scroll-mt-6">
      <div className="mb-4">
        <h2 className="text-xl font-semibold text-stone-900 dark:text-stone-100">
          {getDateKey(startDate) === todayKey ? "Next 7 days" : "Meal plan"}
        </h2>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          {days[0].toLocaleDateString("en-GB", {day:"numeric",month:"short"})} – {days[6].toLocaleDateString("en-GB", {day:"numeric",month:"short",year:"numeric"})}
        </p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" disabled={getDateKey(startDate)<=todayKey} onClick={()=>{const d=new Date(startDate);d.setDate(d.getDate()-7);const today=new Date();today.setHours(0,0,0,0);onWeekChange(d<today?today:d);}} className="nook-fill min-h-11 rounded-full px-4 text-sm font-medium disabled:opacity-40">Previous week</button>
        <button type="button" onClick={()=>{const d=new Date();d.setHours(0,0,0,0);onWeekChange(d);}} className="nook-fill min-h-11 rounded-full px-4 text-sm font-medium">Today</button>
        <button type="button" onClick={()=>{const d=new Date(startDate);d.setDate(d.getDate()+7);onWeekChange(d);}} className="nook-fill min-h-11 rounded-full px-4 text-sm font-medium">Next week</button>
      </div>
      <AutoWeeklyPlanner events={events} startDate={startDate} onSaved={onAutoSaved}/>

      {moveError && (
        <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-400/10 dark:text-red-300">{moveError}</p>
      )}
      {actionError && (
        <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-400/10 dark:text-red-300">{actionError}</p>
      )}
      {!loading && error && (
        <p role="alert" className="mb-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">
          Couldn't load this meal plan, so days may look empty.{" "}
          <button type="button" className="font-semibold underline" onClick={() => void onRefresh()}>Try again</button>
        </p>
      )}
      {loading ? (
        <div className="nook-card rounded-3xl p-6 text-sm text-stone-500 dark:text-stone-400">
          Loading meal plan...
        </div>
      ) : (
        <div className="-mx-4 overflow-x-auto px-4 pb-6 pt-2 sm:mx-0 sm:px-2">
          <div className="flex min-w-max snap-x snap-mandatory items-stretch gap-3 2xl:grid 2xl:min-w-0 2xl:grid-cols-7 2xl:snap-none">
            {days.map((date) => {
              const dateKey = getDateKey(date);
              const isToday = dateKey === todayKey;
              const wasteKind = wasteSchedule[date.getDay()];
              const waste = wasteKind ? wasteTypes[wasteKind] : undefined;
              const dayMeals = sortMeals(
                meals.filter((meal) => meal.date === dateKey),
              );
              const dayEvents = events.filter(
                (event) => eventCoversDate(event, dateKey),
              );
              const planningEvent =
                dayEvents.find(
                  (event) => getMealPlanningEventKind(event) === "duty",
                ) ??
                dayEvents.find(
                  (event) => getMealPlanningEventKind(event) === "leave",
                ) ??
                dayEvents[0];
              const session = fitness ? sessionOn(fitness, dateKey) : "rest";
              const trained = fitness ? dayOf(fitness, dateKey).s?.done === true : false;
              const planningKind = planningEvent
                ? getMealPlanningEventKind(planningEvent)
                : null;

              return (
                <article
                  key={dateKey}
                  onDragOver={(event) => {
                    if (draggedMealId === null) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    setDropDate(dateKey);
                  }}
                  onDragLeave={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node)) setDropDate(null);
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    const rawId = event.dataTransfer.getData("text/plain");
                    const id = Number(rawId) || draggedMealId;
                    setDropDate(null);
                    setDraggedMealId(null);
                    if (id !== null && Number.isInteger(id)) void onMove(id, dateKey);
                  }}
                  className={`flex min-h-[420px] w-[78vw] max-w-[300px] shrink-0 snap-start flex-col nook-card overflow-hidden rounded-3xl transition-all sm:w-[240px] sm:max-w-none lg:w-[260px] 2xl:w-auto 2xl:min-w-0
                    ${dropDate === dateKey && draggedMealId !== null ? "ring-2 ring-emerald-500 ring-offset-2 dark:ring-offset-stone-950" : ""}`}
                >
                  <header
                    className={`border-b px-4 py-4 ${
                      isToday ? "border-emerald-700 dark:border-emerald-400" : "border-line"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p
                          className={`text-lg font-semibold ${isToday ? "text-emerald-700 dark:text-emerald-400" : ""}`}
                        >
                          {date.toLocaleDateString("en-GB", {
                            weekday: "short",
                          })}
                        </p>

                        <p
                          className={`mt-0.5 text-sm ${isToday ? "text-emerald-700 dark:text-emerald-400" : "text-stone-500 dark:text-stone-400"}`}
                        >
                          {date.toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                          })}
                        </p>

                        {planningEvent && (
                          <span
                            title={dayEvents
                              .map((event) => event.title)
                              .join(", ")}
                            className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold ${
                              planningKind === "duty"
                                ? "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300"
                                : planningKind === "leave"
                                  ? "bg-sky-100 text-sky-800 dark:bg-sky-400/15 dark:text-sky-300"
                                  : "bg-fill text-stone-600 dark:text-stone-300"
                            }`}
                          >
                            {planningKind === "duty" ? (
                              <BriefcaseBusiness size={11} />
                            ) : (
                              <CalendarDays size={11} />
                            )}
                            {planningKind === "duty"
                              ? "Duty · prep"
                              : planningKind === "leave"
                                ? "Leave"
                                : "Event"}
                          </span>
                        )}
                        {session !== "rest" && (
                          <Link to={isToday ? "/fitness?view=training" : "/fitness"} className="mt-1 flex min-h-8 items-center gap-1.5 text-[13px] font-medium text-emerald-800 dark:text-emerald-300">
                            {trained ? <Check size={15} aria-hidden="true" /> : <Dumbbell size={15} aria-hidden="true" />}
                            {sessions[session].name}{trained && " done"}
                          </Link>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {waste && (
                          <span
                            role="img"
                            aria-label={waste.label}
                            title={waste.label}
                            className={`h-3 w-3 shrink-0 rounded-full border border-stone-400 dark:border-stone-300 ${waste.color}`}
                          />
                        )}
                      <button
                        type="button"
                        aria-label={`Add meal to ${date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}`}
                        onClick={() => setAddingDate(date)}
                        className="nook-fill flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-emerald-800 dark:text-emerald-300"
                      >
                        <Plus size={15} />
                      </button>
                      </div>
                    </div>
                  </header>

                  <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
                    {dayMeals.length > 0 ? (
                      dayMeals.map((meal) => (
                        <div
                          key={meal.id}
                          draggable={!movingIds.includes(meal.id)}
                          onDragStart={(event) => {
                            event.dataTransfer.setData("text/plain", String(meal.id));
                            event.dataTransfer.effectAllowed = "move";
                            setDraggedMealId(meal.id);
                          }}
                          onDragEnd={() => { setDraggedMealId(null); setDropDate(null); }}
                          className={`group relative rounded-2xl cursor-grab active:cursor-grabbing ${movingIds.includes(meal.id) ? "opacity-50" : ""} bg-soft transition hover:bg-fill`}
                        >
                          <Link
                            to={`/meals/${meal.recipe.id}?mealPlanEntryId=${meal.id}${meal.plannedServings?`&servings=${meal.plannedServings}`:""}`}
                            className="block p-3 pr-10"
                          >
                            <p className="mb-2 flex items-center gap-1 text-xs font-medium text-stone-500 dark:text-stone-400">
                              <GripVertical size={13} aria-hidden="true" />
                              {meal.mealType === "Dinner" && dayMeals.filter((m) => m.mealType === "Dinner").length > 1
                                ? `Dinner ${dayMeals.filter((m) => m.mealType === "Dinner").findIndex((m) => m.id === meal.id) + 1}`
                                : meal.mealType}
                            </p>

                            <div className="flex items-center gap-3 sm:block">
                              <RecipePhoto id={meal.recipe.id} imageUrl={meal.recipe.imageUrl} mealType={meal.mealType} className="h-16 w-16 shrink-0 rounded-xl sm:h-20 sm:w-full" />

                              <p className="min-w-0 text-sm font-medium leading-snug text-stone-800 group-hover:text-emerald-900 dark:text-stone-200 dark:group-hover:text-emerald-300 sm:mt-2">
                                {meal.recipe.name}
                                {meal.plannedServings&&<span className="block text-xs font-normal text-stone-500">{meal.plannedServings} servings</span>}
                              </p>
                            </div>
                          </Link>

                          <div className="mx-3 mb-2 flex items-center gap-2">
                            <label className="text-xs text-stone-500 dark:text-stone-400">
                              <span className="sr-only">Move {meal.recipe.name} to another day</span>
                              <select
                                aria-label={`Move ${meal.recipe.name} to another day`}
                                value=""
                                disabled={movingIds.includes(meal.id)}
                                onChange={(event) => {
                                  if (event.target.value) void onMove(meal.id, event.target.value);
                                }}
                                className="nook-field max-w-[125px] rounded-full px-2 py-1.5 text-xs"
                              >
                                <option value="">Move to…</option>
                                {days.filter((day) => getDateKey(day) !== meal.date).map((day) => (
                                  <option key={getDateKey(day)} value={getDateKey(day)}>
                                    {day.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>
                          {meal.isCooked ? (
                            <p className="mx-3 mb-3 inline-flex items-center gap-1 rounded-full px-1 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                              <Check size={14} aria-hidden="true" /> Cooked
                            </p>
                          ) : (
                          <Link
                            to={`/meals/${meal.recipe.id}?cook=1&mealPlanEntryId=${meal.id}${meal.plannedServings?`&servings=${meal.plannedServings}`:""}`}
                            className="mx-3 mb-3 inline-flex items-center rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-400/10 dark:text-emerald-300">
                            Mark cooked
                          </Link>
                          )}

                          <button
                            type="button"
                            aria-label={`Remove ${meal.recipe.name} from plan`}
                            disabled={removingIds.includes(meal.id)}
                            onClick={() => {
                              const confirmed = window.confirm(
                                `Remove ${meal.recipe.name} from ${meal.mealType.toLowerCase()}?`,
                              );

                              if (confirmed) {
                                void onRemove(meal.id);
                              }
                            }}
                            className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-stone-500 dark:text-stone-400 shadow-sm transition hover:bg-red-50 hover:text-red-600 disabled:opacity-40 dark:bg-stone-900/90 dark:hover:bg-red-400/10 dark:hover:text-red-400"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="flex flex-1 items-center justify-center py-8 text-center">
                        <div>
                          <UtensilsCrossed
                            size={20}
                            className="mx-auto text-stone-500 dark:text-stone-400"
                          />
                          <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
                            {planningKind === "duty"
                              ? "Duty day — prep food"
                              : planningKind === "leave"
                                ? "Leave day — check meals"
                                : planningKind === "event"
                                  ? "Event day — check meal plan"
                                  : "Nothing planned"}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {!loading && (
        <p className="mt-1 text-center text-xs text-stone-500 dark:text-stone-400 sm:hidden">
          Swipe to see the next days
        </p>
      )}

      {addingDate && (
        <AddMealPlanModal
          date={addingDate}
          existingMeals={meals.filter(
            (meal) => meal.date === getDateKey(addingDate),
          )}
          onClose={() => setAddingDate(null)}
          onAdded={onRefresh}
        />
      )}
    </section>
  );
}

export default WeeklyMealPlan;
