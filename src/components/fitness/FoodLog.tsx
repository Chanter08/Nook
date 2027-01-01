import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, X } from "lucide-react";
import { useMealPlan } from "@/hooks/useMealPlan";
import { dayDate, dayOf, eaten, inLimits, parseNumber, targets, whole } from "@/lib/fitness";
import { quickFoods } from "@/lib/fitnessPlan";
import type { Food } from "@/types/fitness";
import type { PlannedMeal } from "@/types/mealPlan";
import type { FitnessViewProps } from "@/components/fitness/viewProps";

const amounts = (food: { k: number; p: number }) => `${whole(food.k)} kcal, ${whole(food.p)} g protein`;
const newId = () => "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function Meter({ label, value, goal, unit, over }: { label: string; value: number; goal: number; unit: string; over?: boolean }) {
  const left = goal - value;
  return <div className="mt-3">
    <p className="flex items-baseline justify-between gap-3 text-sm"><span><span className="text-2xl font-semibold tabular-nums">{whole(value)}</span> of {whole(goal)} {unit}</span>
      <span className={"tabular-nums " + (over ? "font-semibold text-red-700 dark:text-red-300" : "text-stone-500 dark:text-stone-400")}>{left >= 1 ? whole(left) + " left" : over ? whole(-left) + " over" : "Done"}</span></p>
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(value, goal)} aria-valuetext={`${whole(value)} of ${whole(goal)} ${unit}`} className="nook-progress mt-1.5 !h-2.5">
      <div className={"h-full rounded-full " + (over ? "bg-red-600 dark:bg-red-400" : unit === "kcal" ? "bg-amber-600 dark:bg-amber-400" : "bg-emerald-900 dark:bg-emerald-400")} style={{ width: Math.min(100, value / goal * 100) + "%" }} /></div>
  </div>;
}

export default function FoodLog({ log, day, change }: Pick<FitnessViewProps, "log" | "day" | "change">) {
  const data = dayOf(log, day), total = eaten(data), goal = targets(log);
  const [draft, setDraft] = useState({ n: "", k: "", p: "" });
  const [error, setError] = useState("");
  const [removed, setRemoved] = useState<{ day: string; id: string; food: Food } | null>(null);
  const start = useMemo(() => dayDate(day), [day]);
  const plan = useMealPlan(start);
  const planned = plan.meals.filter(meal => meal.date === day);

  // Food entries decide the protein tick again, even after one by hand.
  const add = (food: Food, id = newId()) => { setRemoved(null); change(day, { ["foods." + id]: food, "h.pro": null }); };
  function submit(keep: boolean) {
    const k = parseNumber(draft.k), p = draft.p.trim() ? parseNumber(draft.p) : 0;
    if (!inLimits("k", k) || !inLimits("p", p)) { setError("Enter the calories, and the protein if you know it."); return; }
    const food = { n: draft.n.trim() || "Food", k, p };
    if (keep) change("profile", { foods: [food, ...log.profile.foods].slice(0, 20) });
    add(food); setError(""); setDraft({ n: "", k: "", p: "" });
  }
  function addMeal(meal: PlannedMeal) {
    const { name, calories, proteinGrams } = meal.recipe;
    add({ n: name.slice(0, 120), k: Math.min(5000, calories ?? 0), p: Math.min(400, Math.round((proteinGrams ?? 0) * 10) / 10) }, "m" + meal.id);
  }
  const field = "nook-field mt-1 h-12 w-full rounded-xl px-3", label = "block min-w-0 text-[13px] font-medium text-stone-500 dark:text-stone-400";

  return <section className="nook-card p-4 sm:p-5">
    <h3 className="text-lg font-semibold">Food</h3>
    <Meter label="Calories" value={total.k} goal={goal.kcal} unit="kcal" over={total.k > goal.kcal * 1.05} />
    <Meter label="Protein" value={total.p} goal={goal.protein} unit="g protein" />

    {Object.keys(data.foods ?? {}).length > 0 && <ul className="mt-4 divide-y divide-line border-y border-line">
      {Object.entries(data.foods!).map(([id, food]) => <li key={id} className="flex items-center gap-2 py-1.5">
        <span className="min-w-0 flex-1 break-words text-[15px]">{food.n}<span className="block text-[13px] text-stone-500 dark:text-stone-400">{amounts(food)}</span></span>
        <button type="button" aria-label={"Remove " + food.n} onClick={() => { change(day, { ["foods." + id]: null, "h.pro": null }); setRemoved({ day, id, food }); }}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-stone-500 dark:text-stone-400"><X size={19} /></button></li>)}
    </ul>}
    <p role="status" className="text-sm">{removed?.day === day && <span className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-soft py-1 pl-3.5 pr-1"><span className="min-w-0 truncate">Removed {removed.food.n}</span>
      <button type="button" onClick={() => add(removed.food, removed.id)} className="min-h-11 shrink-0 px-3 font-semibold text-emerald-800 dark:text-emerald-300">Undo</button></span>}</p>

    {planned.length > 0 && <div className="mt-5">
      <h4 className="text-[15px] font-semibold">On the meal plan</h4>
      <ul className="mt-1 divide-y divide-line">{planned.map(meal => {
        const known = typeof meal.recipe.calories === "number", logged = !!data.foods?.["m" + meal.id];
        return <li key={meal.id} className="flex items-center gap-3 py-2">
          <Link to={"/meals/" + meal.recipe.id} className="min-w-0 flex-1 break-words text-[15px]">{meal.recipe.name}<span className="block text-[13px] text-stone-500 dark:text-stone-400">{meal.mealType}. {known
            ? amounts({ k: meal.recipe.calories!, p: meal.recipe.proteinGrams ?? 0 }) + " a serving" : "This recipe has no calories yet"}</span></Link>
          {known && <button type="button" disabled={logged} aria-label={(logged ? "Logged " : "Log one serving of ") + meal.recipe.name} onClick={() => addMeal(meal)} className="nook-fill min-h-11 shrink-0 rounded-full px-4 text-sm font-medium disabled:opacity-60">{logged ? "Logged" : "Log it"}</button>}
        </li>; })}</ul>
    </div>}

    <form className="mt-5" onSubmit={event => { event.preventDefault(); submit(false); }}>
      <label className={label}>Add food<input value={draft.n} maxLength={60} autoComplete="off" onChange={event => setDraft({ ...draft, n: event.target.value })} className={field} /></label>
      <div className="mt-2.5 grid grid-cols-[1fr_1fr_auto] items-end gap-2.5">
        <label className={label}>Kcal<input value={draft.k} inputMode="numeric" autoComplete="off" enterKeyHint="next" onChange={event => setDraft({ ...draft, k: event.target.value })} className={field} /></label>
        <label className={label}>Protein, g<input value={draft.p} inputMode="decimal" autoComplete="off" enterKeyHint="done" onChange={event => setDraft({ ...draft, p: event.target.value })} className={field} /></label>
        <button type="submit" className="nook-primary flex h-12 items-center gap-1.5 rounded-full px-5 text-sm font-medium"><Plus size={17} aria-hidden="true" />Add</button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
      <button type="button" onClick={() => submit(true)} className="min-h-11 text-sm font-medium text-emerald-800 dark:text-emerald-300">Add and keep as a quick food</button>
    </form>

    <div className="mt-1 flex flex-wrap gap-2">
      {[...log.profile.foods, ...quickFoods].map((food, index) => <button key={index} type="button" aria-label={`Add ${food.n}, ${amounts(food)}`} onClick={() => add(food)} className="nook-fill min-h-11 rounded-2xl px-3.5 py-2 text-left text-sm leading-tight">
        {food.n}<span className="block text-xs text-stone-500 dark:text-stone-400">{amounts(food)}</span></button>)}
    </div>
  </section>;
}
