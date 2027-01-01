import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy } from "lucide-react";
import { getWorkouts } from "@/api/workouts";
import Barbell from "@/components/fitness/Barbell";
import StrengthProfile from "@/components/fitness/StrengthProfile";
import WeightChart from "@/components/fitness/WeightChart";
import { copyText } from "@/lib/copyText";
import { activeHabits, addDays, average, checkIn, currentWeight, habitState, logAsCsv, oneDecimal, planLine, sessionOn, showDay, showLift, showPace, weekSummary, weighDays } from "@/lib/fitness";
import { exercises } from "@/lib/fitnessPlan";
import { strengthProfile } from "@/lib/strengthProfile";
import type { FitnessLog } from "@/types/fitness";
import type { Workout } from "@/types/workouts";
import type { FitnessViewProps } from "@/components/fitness/viewProps";

const quiet = "text-stone-500 dark:text-stone-400";
const headCell = "py-2 pr-3 text-left text-[13px] font-medium text-stone-500 dark:text-stone-400", cell = "py-2.5 pr-3 align-top";

/** Without change it is someone else's shared log: the same numbers, nothing to press. */
export default function ProgressView({ log, change }: { log: FitnessLog; change?: FitnessViewProps["change"] }) {
  const [range, setRange] = useState<"12" | "all">("12"), [copied, setCopied] = useState("");
  const own = change !== undefined, [imported, setImported] = useState<Workout[] | "failed" | null>(null);
  useEffect(() => {
    let active = true;
    if (own) getWorkouts().then(list => { if (active) setImported(list); }).catch(() => { if (active) setImported("failed"); });
    return () => { active = false; };
  }, [own]);
  // Only with an imported history. Before that the plain table of Nook's own lifts says enough.
  const strength = useMemo(() => Array.isArray(imported) && imported.length ? strengthProfile(log, imported) : null, [log, imported]);
  const { profile, days, today } = log, weight = currentWeight(log), now = average(log, today), before = average(log, addDays(today, -7)), advice = checkIn(log);
  const plan = planLine(profile), keys = Object.keys(days).sort(), weighed = weighDays(log), waist = keys.filter(key => days[key].waist).at(-1);
  const planDate = (index: number) => addDays(profile.startDate, Math.max(0, index) * 7);
  const milestones: number[] = [];
  for (let kg = Math.ceil(profile.start / 5) * 5 - 5; kg > profile.goal; kg -= 5) milestones.push(kg);
  milestones.push(profile.goal);
  const lifts = Object.keys(exercises).flatMap(id => { const done = keys.filter(key => days[key].s?.ex?.[id]?.r); return done.length ? [{ id, first: days[done[0]].s!.ex![id], last: days[done.at(-1)!].s!.ex![id] }] : []; });
  const runs = keys.filter(key => days[key].s?.km && days[key].s?.min && sessionOn(log, key) === "run").slice(-8).reverse();
  const habits = activeHabits(log).map(habit => {
    const states = Array.from({ length: 28 }, (_, i) => addDays(today, -i)).filter(key => days[key]).map(key => habitState(log, habit, key)).filter(state => state !== null);
    return { habit, percent: states.length ? Math.round(states.filter(Boolean).length / states.length * 100) : null };
  });
  async function copy(what: string, text: string) { setCopied(await copyText(text) ? what : "failed"); }
  const stats: [string, string][] = [
    ["7-day average", weight ? oneDecimal(weight) + " kg" : "No data"],
    ["Against last week", now && before ? (before.value >= now.value ? "−" : "+") + oneDecimal(Math.abs(before.value - now.value)) + " kg" : "No data"],
    [`Waist, aim under ${Math.floor(profile.height / 2) + 1} cm`, waist ? days[waist].waist + " cm" : "No data"],
    [profile.goal + " kg on plan", showDay(planDate(plan.length - 1), { month: "short", year: "numeric" })],
  ];

  return <div className="mt-5 grid grid-cols-1 gap-4">
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Barbell start={profile.start} goal={profile.goal} now={weight ?? profile.start} />
      <section className="nook-card flex flex-col p-4 sm:p-5">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4">{stats.map(([label, value]) => <div key={label} className="flex flex-col-reverse justify-end"><dt className={"text-[13px] " + quiet}>{label}</dt><dd className="text-2xl font-semibold tabular-nums">{value}</dd></div>)}</dl>
      </section>
    </div>

    <section className="nook-card p-4 sm:p-5">
      <h2 className="text-lg font-semibold">{advice.title}</h2>
      <p className="mt-1 max-w-prose text-[15px]">{advice.text}</p>
      {change && <><div className="mt-4 flex flex-wrap gap-2">
        {advice.change && <button type="button" onClick={() => change("profile", { adj: (profile.adj ?? 0) + advice.change!, adjDate: today })} className="nook-primary min-h-11 rounded-full px-5 text-sm font-medium">{advice.change < 0 ? "Cut" : "Add"} {Math.abs(advice.change)} kcal a day</button>}
        <button type="button" onClick={() => void copy("week", weekSummary(log))} className={(advice.change ? "nook-fill" : "nook-primary") + " flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-medium"}>{copied === "week" ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}Copy my week</button>
      </div>
      <p role="status" className={"mt-2 text-sm " + quiet}>{copied === "week" ? "Copied. Paste it to your trainer and say “check in”." : copied === "csv" ? "Copied. Paste it into a spreadsheet." : copied === "failed" ? "The browser blocked copying." : "Copies your last 7 days as text for a check-in, with any pain you logged."}</p></>}
    </section>

    <section className="nook-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Weight against the plan</h2>
        <div role="group" aria-label="Chart range" className="nook-segmented w-full sm:w-64">{([["12", "12 weeks"], ["all", "To goal"]] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={range === value} onClick={() => setRange(value)}>{label}</button>)}</div></div>
      <p className={"mt-2 text-sm " + quiet}>Solid line: 7-day average. Dots: daily weigh-ins. Dashed line: plan.</p>
      <WeightChart log={log} range={range} />
      <ol className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">{milestones.map(kg => { const hit = weight !== null && weight <= kg; return <li key={kg} className="flex items-center gap-2.5">
        <span className={"flex h-7 w-7 shrink-0 items-center justify-center rounded-full " + (hit ? "bg-emerald-900 text-white" : "border-[1.5px] border-stone-400")}>{hit && <Check size={16} strokeWidth={3} aria-hidden="true" />}</span>
        <span className="min-w-0 text-[13px]"><span className="block text-base font-semibold tabular-nums">{kg} kg</span><span className={quiet}>{hit ? "Done" : "by " + showDay(planDate(plan.findIndex(x => x <= kg + .001)), { day: "numeric", month: "short", year: "numeric" })}</span></span></li>; })}</ol>
      {weighed.length > 0 && <details className="mt-3"><summary className="flex min-h-11 items-center text-sm font-medium text-emerald-800 dark:text-emerald-300">All weigh-ins</summary>
        <table className="w-full text-sm tabular-nums"><thead><tr><th scope="col" className={headCell}>Date</th><th scope="col" className={headCell}>Weight</th><th scope="col" className={headCell}>7-day average</th></tr></thead>
          <tbody className="divide-y divide-line">{[...weighed].reverse().map(key => <tr key={key}><td className={cell}>{showDay(key, { day: "numeric", month: "short", year: "numeric" })}</td><td className={cell}>{days[key].w} kg</td><td className={cell}>{oneDecimal(average(log, key)!.value)} kg</td></tr>)}</tbody></table></details>}
    </section>

    {strength && <StrengthProfile profile={strength} />}
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
      <section className="nook-card p-4 sm:p-5"><h2 className="text-lg font-semibold">Habits, last 4 weeks</h2>
        <ul className="mt-3 space-y-3 text-[15px]">{habits.map(({ habit, percent }) => <li key={habit.id}><p className="flex justify-between gap-3"><span className="min-w-0 break-words">{habit.n}</span><span className="font-semibold tabular-nums">{percent === null ? "No data" : percent + "%"}</span></p>
          <div aria-hidden="true" className="nook-progress mt-1"><div className="h-full rounded-full bg-emerald-900 dark:bg-emerald-400" style={{ width: (percent ?? 0) + "%" }} /></div></li>)}</ul>
        <p className={"mt-3 text-sm " + quiet}>Counts the days you logged something. Aim for 80%, not 100%.</p></section>
      {!strength && <section className="nook-card p-4 sm:p-5"><h2 className="text-lg font-semibold">Strength</h2>
        {lifts.length ? <table className="mt-1 w-full text-sm tabular-nums"><thead><tr><th scope="col" className={headCell}>Lift</th><th scope="col" className={headCell}>First</th><th scope="col" className={headCell}>Latest</th></tr></thead>
          <tbody className="divide-y divide-line">{lifts.map(x => <tr key={x.id}><td className={cell}>{exercises[x.id].name}</td><td className={cell}>{showLift(x.id, x.first)}</td><td className={cell + " font-semibold"}>{showLift(x.id, x.last)}</td></tr>)}</tbody></table>
          : <p className={"mt-1 text-sm " + quiet}>Finish your first gym session and your lifts show here. Strength holding steady while weight drops means you are losing fat, not muscle.</p>}
        {own && imported === "failed" && <p className={"mt-2 text-sm " + quiet}>Workouts you brought in from Hevy need a connection to Nook.</p>}
        {own && Array.isArray(imported) && <p className={"mt-2 text-sm " + quiet}>Used Hevy before? <Link to="/fitness?view=plan" className="font-medium text-emerald-800 underline underline-offset-4 dark:text-emerald-300">Bring your workouts in</Link> to see what you can do and where there is room.</p>}</section>}
      <section className="nook-card p-4 sm:p-5"><h2 className="text-lg font-semibold">Runs</h2>
        {runs.length ? <table className="mt-1 w-full text-sm tabular-nums"><thead><tr><th scope="col" className={headCell}>Date</th><th scope="col" className={headCell}>Distance</th><th scope="col" className={headCell}>Pace per km</th></tr></thead>
          <tbody className="divide-y divide-line">{runs.map(key => { const s = days[key].s!; return <tr key={key}><td className={cell}>{showDay(key, { day: "numeric", month: "short" })}</td><td className={cell}>{s.km} km</td><td className={cell}>{showPace(s.min! / s.km!)}</td></tr>; })}</tbody></table>
          : <p className={"mt-1 text-sm " + quiet}>{profile.bench && `Your benchmark is 5 km in ${showPace(profile.bench)}, or ${showPace(profile.bench / 5)} per km. `}Logged runs appear here.</p>}</section>
    </div>
    {change && <button type="button" onClick={() => void copy("csv", logAsCsv(log))} className="nook-fill min-h-11 justify-self-start rounded-full px-5 text-sm font-medium">{copied === "csv" ? "Copied" : "Copy my log for a spreadsheet"}</button>}
  </div>;
}
