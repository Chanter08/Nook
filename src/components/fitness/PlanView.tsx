import { useState } from "react";
import ImportHevy from "@/components/fitness/ImportHevy";
import ImportLog from "@/components/fitness/ImportLog";
import SharingSettings from "@/components/fitness/SharingSettings";
import NumberField from "@/components/fitness/NumberField";
import { goalProblem, mondayOf, oneDecimal, parseMinutes, showPace, targets, whole } from "@/lib/fitness";
import { habitIdeas, sampleDay } from "@/lib/fitnessPlan";
import type { FitnessChanges, FitnessPerson, Habit } from "@/types/fitness";
import type { FitnessViewProps } from "@/components/fitness/viewProps";

const newHabitId = () => "x" + Date.now().toString(36);
const quiet = "text-stone-500 dark:text-stone-400", title = "text-lg font-semibold", card = "nook-card p-4 sm:p-5";
const label = "block min-w-0 text-[13px] font-medium text-stone-500 dark:text-stone-400", field = "nook-field mt-1 h-12 w-full rounded-xl px-3";

function HabitName({ habit, onSave }: { habit: Habit; onSave: (name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return <input aria-label="Habit name" maxLength={40} value={draft ?? habit.n} onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }}
    onBlur={() => { const name = draft?.trim(); setDraft(null); if (name && name !== habit.n) onSave(name); }} className={"nook-field h-12 min-w-0 flex-1 rounded-xl px-3 " + (habit.off ? "opacity-60" : "")} />;
}

export default function PlanView({ log, day, change, changeMany, people, onPeople }: FitnessViewProps & {
  changeMany: (docs: Record<string, FitnessChanges>) => void; people: FitnessPerson[] | null; onPeople: (people: FitnessPerson[]) => void;
}) {
  const { profile } = log, goal = targets(log), [error, setError] = useState("");
  const set = (changes: FitnessChanges) => { setError(""); change("profile", changes); };
  const setWeights = (next: { height?: number | null; start?: number | null; goal?: number | null }) => {
    const all = { ...profile, ...next }, problem = goalProblem(all.height!, all.start!, all.goal!);
    if (problem) setError(problem); else set(next);
  };
  const choice = (name: "act" | "pace", text: string, options: [number, string][]) => <label className={label}>{text}<select value={profile[name]} onChange={event => set({ [name]: Number(event.target.value) })} className={field}>{options.map(([value, option]) => <option key={value} value={value}>{option}</option>)}</select></label>;
  const ideas = habitIdeas.filter(name => !profile.habits.some(habit => habit.n === name));
  const addHabit = (n: string) => set({ habits: [...profile.habits, { id: newHabitId(), n }] });
  const editHabit = (index: number, patch: Partial<Habit>) => set({ habits: profile.habits.map((habit, i) => i === index ? { ...habit, ...patch } : habit) });
  const build: [string, string][] = [["Energy at complete rest", whole(goal.rest) + " kcal"], ["With daily life and training", whole(goal.total) + " kcal"], [`Deficit, ${Math.round(profile.pace * 100)}%`, "−" + whole(goal.total * profile.pace) + " kcal"]];
  const total = sampleDay.reduce((sum, meal) => ({ k: sum.k + meal.k, p: sum.p + meal.p }), { k: 0, p: 0 }), gap = goal.kcal - total.k;

  return <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
    <section className={card}>
      <h2 className={title}>Daily targets</h2>
      <dl className="mt-3 grid grid-cols-2 gap-4">{[[whole(goal.kcal), "kcal"], [goal.protein + " g", "protein, the one to hit"], [goal.carbs + " g", "carbs, flexible"], [goal.fat + " g", "fat, flexible"]].map(([value, name]) => <div key={name} className="flex flex-col-reverse justify-end"><dt className={"text-[13px] " + quiet}>{name}</dt><dd className="text-2xl font-semibold tabular-nums">{value}</dd></div>)}</dl>
      <h3 className="mt-5 font-semibold">How it is built</h3>
      <ul className="mt-1 divide-y divide-line text-[15px]">
        {build.map(([name, value]) => <li key={name} className="flex justify-between gap-3 py-2"><span>{name}</span><span className="shrink-0 font-medium tabular-nums">{value}</span></li>)}
        {!!profile.adj && <li className="flex items-center justify-between gap-3"><span>Check-in changes</span><span className="flex shrink-0 items-center gap-1 font-medium tabular-nums"><button type="button" onClick={() => set({ adj: null, adjDate: null })} className="min-h-11 px-3 text-sm text-emerald-800 dark:text-emerald-300">Reset</button>{profile.adj > 0 ? "+" : "−"}{Math.abs(profile.adj)} kcal</span></li>}
        <li className="flex justify-between gap-3 py-2"><span>Expected loss</span><span className="font-medium tabular-nums">{oneDecimal(goal.weeklyLoss)} kg a week</span></li>
      </ul>
      <p className={"mt-2 text-sm " + quiet}>Mifflin-St Jeor formula. Recalculates for every 2.5 kg you lose, and never drops below 1,500 kcal.</p>
    </section>

    <section className={card}>
      <h2 className={title}>About you</h2>
      {(!profile.age || !profile.sex) && <p className="mt-2 rounded-2xl bg-soft p-3.5 text-sm">Add your age and sex. Until then the calories are an estimate for a 30-year-old, halfway between the male and female formulas, and can be off by about 150 kcal.</p>}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <NumberField label="Age" name="age" integer value={profile.age} onSave={age => set({ age })} />
        <label className={label}>Sex, for the formula<select value={profile.sex ?? ""} onChange={event => set({ sex: event.target.value || null })} className={field}><option value="">Choose</option><option value="m">Male</option><option value="f">Female</option></select></label>
        <NumberField label="Height, cm" name="height" required value={profile.height} onSave={height => setWeights({ height })} />
        <NumberField label="Start weight, kg" name="start" required value={profile.start} onSave={start => setWeights({ start })} />
        <NumberField label="Goal weight, kg" name="goal" required value={profile.goal} onSave={next => setWeights({ goal: next })} />
        {choice("act", "Daily life, with training", [[1.4, "Mostly sitting"], [1.55, "On my feet a lot"], [1.7, "Physical job"]])}
        {choice("pace", "Pace", [[.17, "Gentle"], [.22, "Standard"], [.27, "Hard"]])}
        <NumberField label="Step goal, week 1" name="steps" integer required value={profile.steps} onSave={steps => set({ steps })} />
        <NumberField label="5 km time, mm:ss" name="bench" value={profile.bench} parse={parseMinutes} show={showPace} onSave={bench => set({ bench })} />
        <label className={label}>Training starts<input type="date" value={profile.startDate} onChange={event => { if (event.target.value) set({ startDate: mondayOf(event.target.value) }); }} className={field} /></label>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
      <label className="mt-3 flex min-h-11 items-center justify-between gap-4 text-[15px]">I'm protecting a knee<input type="checkbox" className="nook-switch" checked={profile.knee === true} onChange={event => set({ knee: event.target.checked })} /></label>
    </section>

    <section className={card}>
      <h2 className={title}>Your habits</h2><p className={"mt-1 text-sm " + quiet}>Five is plenty. Add one only when the others are above 80%.</p>
      <ul className="mt-3 space-y-2">{profile.habits.map((habit, index) => <li key={habit.id} className="flex items-center gap-3"><HabitName habit={habit} onSave={n => editHabit(index, { n })} />
        <input type="checkbox" className="nook-switch" aria-label={habit.n + " on"} checked={!habit.off} onChange={event => editHabit(index, { off: !event.target.checked })} /></li>)}</ul>
      {profile.habits.length < 12 && <div className="mt-3 flex flex-wrap gap-2">{[...ideas, "New habit"].map(name => <button key={name} type="button" onClick={() => addHabit(name)} className="nook-fill min-h-11 rounded-full px-4 text-sm">{name === "New habit" ? "Add your own" : "Add: " + name}</button>)}</div>}
    </section>

    <section className={card}>
      <h2 className={title}>A day that fits</h2><p className={"mt-1 text-sm " + quiet}>{whole(total.k)} kcal and {total.p} g protein in total. Values are approximate, so check your labels.</p>
      <ul className="mt-1 divide-y divide-line">{sampleDay.map(meal => <li key={meal.name} className="flex items-center gap-3 py-2.5"><p className="min-w-0 flex-1 text-[15px]"><span className="font-medium">{meal.name}.</span> {meal.text}<span className={"block text-[13px] " + quiet}>{meal.k} kcal, {meal.p} g protein</span></p>
        <button type="button" disabled={!!log.days[day]?.foods?.["s" + meal.name]} aria-label={"Log " + meal.name.toLowerCase()} onClick={() => change(day, { ["foods.s" + meal.name]: { n: meal.name + ": " + meal.text.split(",")[0], k: meal.k, p: meal.p }, "h.pro": null })} className="nook-fill min-h-11 shrink-0 rounded-full px-4 text-sm font-medium disabled:opacity-60">{log.days[day]?.foods?.["s" + meal.name] ? "Logged" : "Log it"}</button></li>)}</ul>
      {Math.abs(gap) > 120 && <p className="mt-2 text-sm">Your target is {whole(Math.abs(gap))} kcal {gap > 0 ? "higher: add more rice, potatoes or fruit" : "lower: halve the rice and potatoes first"}.</p>}
    </section>

    <section className={card}>
      <h2 className={title}>Rules that do the work</h2>
      <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[15px]"><li>Protein at every meal, 35 to 50 g.</li><li>Half the plate is vegetables at lunch and dinner.</li><li>Weigh oils, nuts, cheese and sauces. They hide the most calories.</li><li>Drink water, black coffee or zero drinks. About 2.5 litres a day, more when you train.</li><li>Plan two treats a week inside the target. A planned pizza beats a secret one.</li><li>After a big meal, go back to normal at the next one. No skipping, no punishment cardio.</li></ol>
    </section>
    <section className={card + " text-[15px]"}>
      <h2 className={title}>Hungry at night?</h2><p className="mt-1">Move 200 kcal from breakfast to the evening and have yogurt with berries. The daily total matters, not the clock.</p>
      <h2 className={title + " mt-5"}>Supplements</h2><p className="mt-1">None are needed. Creatine, 3 to 5 g a day, helps strength and can add about 1 kg of water at first. Whey is just convenient protein.</p>
      <h2 className={title + " mt-5"}>Check with a doctor first if</h2><p className="mt-1">You get chest pain, dizziness or unusual breathlessness, have high blood pressure or a heart condition, take diabetes or blood pressure medication, are pregnant, or have had an eating disorder. This plan is general coaching, not medical care.</p>
    </section>
    <SharingSettings people={people} onChange={onPeople} />
    <div className="grid gap-4"><ImportHevy /><ImportLog changeMany={changeMany} /></div>
  </div>;
}
