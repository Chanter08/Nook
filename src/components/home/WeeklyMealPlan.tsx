import { Link } from "react-router-dom";
import type { PlannedMeal } from "@/types/mealPlan";
import { assetUrl } from "@/api/client";
import {
  BriefcaseBusiness,
  CalendarDays,
  Check,
  Plus,
  Trash2,
  GripVertical,
  UtensilsCrossed,
} from "lucide-react";
import { useState } from "react";
import AutoWeeklyPlanner from "@/components/home/AutoWeeklyPlanner";
import AddMealPlanModal from "@/components/home/AddMealPlanModal";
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

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(startDate);
    date.setDate(date.getDate() + index);
    return date;
  });

  return (
    <section id="meal-plan" className="mt-8 min-w-0 scroll-mt-6">
      <div className="mb-4">
        <p className="text-sm text-stone-500 dark:text-stone-400">
          What's cooking
        </p>
        <h2 className="text-xl font-semibold text-stone-900 dark:text-stone-100">
          {getDateKey(startDate) === todayKey ? "Next 7 days" : "Meal plan"}
        </h2>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          {days[0].toLocaleDateString("en-GB", {day:"numeric",month:"short"})} – {days[6].toLocaleDateString("en-GB", {day:"numeric",month:"short",year:"numeric"})}
        </p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" disabled={getDateKey(startDate)<=todayKey} onClick={()=>{const d=new Date(startDate);d.setDate(d.getDate()-7);const today=new Date();today.setHours(0,0,0,0);onWeekChange(d<today?today:d);}} className="rounded-xl border px-3 py-2 text-sm disabled:opacity-40 dark:border-white/15">Previous week</button>
        <button type="button" onClick={()=>{const d=new Date();d.setHours(0,0,0,0);onWeekChange(d);}} className="rounded-xl border px-3 py-2 text-sm dark:border-white/15">Today</button>
        <button type="button" onClick={()=>{const d=new Date(startDate);d.setDate(d.getDate()+7);onWeekChange(d);}} className="rounded-xl border px-3 py-2 text-sm dark:border-white/15">Next week</button>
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
        <div className="rounded-3xl bg-stone-100 p-6 text-sm text-stone-500 dark:bg-white/[0.045] dark:text-stone-400 dark:ring-1 dark:ring-white/[0.06]">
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
                  className={`flex min-h-[420px] w-[78vw] max-w-[300px] shrink-0 snap-start flex-col overflow-hidden rounded-3xl border transition-all sm:w-[240px] sm:max-w-none lg:w-[260px] 2xl:w-auto 2xl:min-w-0
                    ${dropDate === dateKey && draggedMealId !== null ? "ring-2 ring-emerald-500 ring-offset-2 dark:ring-offset-stone-950" : ""}
                    ${
                      isToday
                        ? "relative z-10 border-emerald-400 bg-white shadow-lg shadow-black/10 sm:-translate-y-1 dark:border-emerald-500/40 dark:bg-white/[0.035] dark:shadow-black/30"
                        : planningKind === "duty"
                          ? "border-amber-300 bg-white dark:border-amber-400/25 dark:bg-white/[0.035]"
                          : planningKind === "leave"
                            ? "border-sky-200 bg-white dark:border-sky-400/20 dark:bg-white/[0.035]"
                            : "border-stone-200 bg-white dark:border-white/[0.07] dark:bg-white/[0.035]"
                    }`}
                >
                  <header
                    className={`border-b px-4 py-4 ${
                      isToday
                        ? "border-emerald-600 bg-emerald-700 dark:border-emerald-500 dark:bg-emerald-700"
                        : planningKind === "duty"
                          ? "border-amber-100 bg-amber-50/70 dark:border-amber-400/10 dark:bg-amber-400/[0.05]"
                          : planningKind === "leave"
                            ? "border-sky-100 bg-sky-50/70 dark:border-sky-400/10 dark:bg-sky-400/[0.04]"
                            : "border-stone-100 dark:border-white/[0.06]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p
                          className={`text-sm font-semibold ${isToday ? "text-white" : "text-stone-800 dark:text-stone-200"}`}
                        >
                          {date.toLocaleDateString("en-GB", {
                            weekday: "short",
                          })}
                        </p>

                        <p
                          className={`mt-0.5 text-sm ${isToday ? "text-emerald-100" : "text-stone-500 dark:text-stone-400"}`}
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
                            className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wide ${
                              planningKind === "duty"
                                ? isToday
                                  ? "bg-amber-300 text-amber-950"
                                  : "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300"
                                : planningKind === "leave"
                                  ? isToday
                                    ? "bg-sky-200 text-sky-950"
                                    : "bg-sky-100 text-sky-800 dark:bg-sky-400/15 dark:text-sky-300"
                                  : isToday
                                    ? "bg-white/20 text-white"
                                    : "bg-stone-100 text-stone-600 dark:bg-white/[0.08] dark:text-stone-300"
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
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${isToday ? "bg-white/15 text-white hover:bg-white/25" : "bg-stone-100 text-stone-500 hover:bg-emerald-100 hover:text-emerald-800 dark:bg-white/[0.06] dark:text-stone-400 dark:hover:bg-emerald-400/10 dark:hover:text-emerald-400"}`}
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
                          className={`group relative rounded-2xl cursor-grab active:cursor-grabbing ${movingIds.includes(meal.id) ? "opacity-50" : ""} bg-stone-50 transition hover:bg-stone-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.07]`}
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
                              {meal.recipe.imageUrl ? (
                                <img
                                  src={assetUrl(meal.recipe.imageUrl) ?? undefined}
                                  alt={meal.recipe.name}
                                  className="h-16 w-16 shrink-0 rounded-xl object-cover sm:h-20 sm:w-full"
                                />
                              ) : (
                                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-stone-200 text-stone-500 dark:bg-white/[0.06] dark:text-stone-400 sm:h-20 sm:w-full">
                                  <UtensilsCrossed size={18} />
                                </div>
                              )}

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
                                className="max-w-[125px] rounded-full border border-stone-200 bg-white px-2 py-1.5 text-xs text-stone-600 dark:border-white/10 dark:bg-stone-800 dark:text-stone-200"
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
                            className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-stone-500 dark:text-stone-400 shadow-sm transition hover:bg-red-50 hover:text-red-600 disabled:opacity-40 dark:bg-[#292e2a]/90 dark:hover:bg-red-400/10 dark:hover:text-red-400"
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
