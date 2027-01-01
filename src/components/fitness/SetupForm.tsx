import { useState, type FormEvent } from "react";
import ImportLog from "@/components/fitness/ImportLog";
import { addDays, dayKey, goalProblem, inLimits, mondayOf, parseMinutes, parseNumber, type LimitName } from "@/lib/fitness";
import type { FitnessChanges } from "@/types/fitness";

const label = "block text-[13px] font-medium text-stone-500 dark:text-stone-400", field = "nook-field mt-1 h-12 w-full rounded-xl px-3";
export default function SetupForm({ changeMany }: { changeMany: (docs: Record<string, FitnessChanges>) => void }) {
  const [form, setForm] = useState(() => ({ height: "", start: "", goal: "", bench: "", startDate: mondayOf(addDays(dayKey(), 6)) }));
  const [knee, setKnee] = useState(false), [error, setError] = useState("");
  const input = (name: keyof typeof form, text: string, extra: object = {}) => <label className={label}>{text}<input inputMode="decimal" autoComplete="off" value={form[name]} onChange={event => setForm({ ...form, [name]: event.target.value })} className={field} {...extra} /></label>;
  function submit(event: FormEvent) {
    event.preventDefault();
    const numbers = { height: parseNumber(form.height), start: parseNumber(form.start), goal: parseNumber(form.goal) }, bench = form.bench.trim() ? parseMinutes(form.bench) : undefined;
    const wrong = (Object.keys(numbers) as LimitName[]).some(name => !inLimits(name, numbers[name as keyof typeof numbers]));
    const problem = wrong ? "Enter your height in cm, and both weights in kg." : goalProblem(numbers.height!, numbers.start!, numbers.goal!)
      ?? (form.bench.trim() && !inLimits("bench", bench) ? "Enter the 5 km time as minutes and seconds, such as 31:30." : !form.startDate ? "Choose when training starts." : null);
    if (problem) { setError(problem); return; }
    changeMany({ profile: { ...numbers, startDate: mondayOf(form.startDate), ...(bench ? { bench } : {}), ...(knee ? { knee } : {}) } });
  }
  return <div className="mt-5 grid max-w-xl gap-4">
    <form onSubmit={submit} className="nook-card p-4 sm:p-5">
      <h2 className="text-lg font-semibold">Start your plan</h2>
      <p className="mt-1 text-[15px]">Habits, weigh-ins, food and three gym sessions a week, aimed at losing fat while keeping muscle. Only your login can see it.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {input("height", "Height, cm")}{input("start", "Weight now, kg")}{input("goal", "Goal weight, kg")}{input("bench", "5 km time, optional", { placeholder: "mm:ss", inputMode: "text" })}
        <label className={label + " col-span-2"}>Training starts, week of<input type="date" required value={form.startDate} onChange={event => setForm({ ...form, startDate: event.target.value })} className={field} /></label>
      </div>
      <label className="mt-4 flex min-h-11 items-center justify-between gap-4 text-[15px]"><span>I'm protecting a knee<span className="block text-[13px] text-stone-500 dark:text-stone-400">Adds knee swaps, rules and a check after each session</span></span><input type="checkbox" className="nook-switch" checked={knee} onChange={event => setKnee(event.target.checked)} /></label>
      {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
      <button type="submit" className="nook-primary mt-4 min-h-12 w-full rounded-full px-6 font-medium sm:w-auto">Start</button>
      <p className="mt-4 text-sm text-stone-500 dark:text-stone-400">General coaching, not medical care. Check with a doctor first if you have a heart condition, high blood pressure or diabetes, get chest pain or dizziness, are pregnant, or have had an eating disorder.</p>
    </form>
    <ImportLog changeMany={changeMany} />
  </div>;
}
