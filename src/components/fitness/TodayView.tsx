import { Check } from "lucide-react";
import DayPicker from "@/components/fitness/DayPicker";
import FoodLog from "@/components/fitness/FoodLog";
import NumberField from "@/components/fitness/NumberField";
import PainToday from "@/components/fitness/PainToday";
import { activeHabits, addDays, dayDate, dayOf, goodDayRun, habitScore, habitState, mondayOf, sessionOn, showDay, stepGoal, targets, whole } from "@/lib/fitness";
import { sessions } from "@/lib/fitnessPlan";
import type { FitnessViewProps, OpenPain } from "@/components/fitness/viewProps";

export default function TodayView({ log, day, onDay, change, onPain }: FitnessViewProps & { onPain: OpenPain }) {
  const data = dayOf(log, day), goal = targets(log), session = sessionOn(log, day), score = habitScore(log, day), run = goodDayRun(log);
  const week = Array.from({ length: 7 }, (_, i) => addDays(mondayOf(day), i));
  const hints: Record<string, string> = {
    pro: goal.protein + " g", cal: "About " + whole(goal.kcal) + " kcal", steps: whole(stepGoal(log, day)), sleep: "Lights out early",
    move: session === "rest" && day < log.profile.startDate ? "Starts " + showDay(log.profile.startDate) : sessions[session].name,
  };
  return <>
    <DayPicker day={day} today={log.today} note={day < log.profile.startDate ? "Starts " + showDay(log.profile.startDate, { day: "numeric", month: "short" }) : sessions[session].name} onChange={onDay} />
    <section className="nook-card p-4 sm:p-5">
      <h3 className="text-lg font-semibold">Morning numbers</h3>
      <div key={day} className="mt-3 grid grid-cols-3 gap-2.5">
        <NumberField label="Weight, kg" name="w" value={data.w} large onSave={w => change(day, { w })} />
        <NumberField label="Waist, cm" name="waist" value={data.waist} large onSave={waist => change(day, { waist })} />
        {/* A new count decides the tick again, even after one by hand. */}
        <NumberField label="Steps" name="steps" value={data.steps} integer large onSave={steps => change(day, { steps, "h.steps": null })} />
      </div>
      <p className="mt-2.5 text-[13px] text-stone-500 dark:text-stone-400">Weigh after the toilet, before breakfast. Waist once a week, at the navel.</p>
    </section>
    {day === log.today && <PainToday log={log} onPain={onPain} />}

    <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
      <section className="nook-card p-4 sm:p-5">
        <h3 className="sr-only">Habits this week</h3>
        <div className="grid grid-cols-7">
          {week.map(key => <button key={key} type="button" disabled={key > log.today} aria-pressed={key === day} aria-label={"Show " + showDay(key, { weekday: "long", day: "numeric", month: "long" })} onClick={() => onDay(key)}
            className={"mx-auto flex h-14 w-full max-w-14 flex-col items-center justify-center rounded-2xl text-[13px] leading-tight disabled:opacity-45 " + (key === day ? "bg-emerald-900 font-semibold text-white" : "text-stone-500 dark:text-stone-400")}>
            {showDay(key, { weekday: "short" })}<span className="text-base font-semibold tabular-nums">{dayDate(key).getDate()}</span></button>)}
        </div>
        <ul className="mt-2 divide-y divide-line">
          {activeHabits(log).map(habit => <li key={habit.id} className="py-2.5">
            <p className="flex items-baseline justify-between gap-3"><span className="min-w-0 break-words text-[15px] font-medium">{habit.n}</span>
              <span className="shrink-0 text-[13px] text-stone-500 dark:text-stone-400">{hints[habit.id]}</span></p>
            <div className="mt-1 grid grid-cols-7">
              {week.map(key => {
                const state = habitState(log, habit, key);
                if (state === null) return <span key={key} className="flex h-11 items-center justify-center text-xs text-stone-500 dark:text-stone-400">Rest</span>;
                return <button key={key} type="button" aria-pressed={state} disabled={key > log.today} aria-label={`${habit.n}, ${showDay(key, { weekday: "long", day: "numeric", month: "long" })}`}
                  onClick={() => change(key, { ["h." + habit.id]: !state })} className="flex h-11 items-center justify-center disabled:opacity-35">
                  <span className={"flex h-8 w-8 items-center justify-center rounded-full " + (state ? "bg-emerald-900 text-white" : "border-[1.5px] " + (key === day ? "border-emerald-700 dark:border-emerald-400" : "border-stone-400"))}>
                    {state && <Check size={18} strokeWidth={3} aria-hidden="true" />}</span></button>;
              })}
            </div>
          </li>)}
        </ul>
        <p className="border-t border-line pt-3 text-sm"><span className="font-semibold">{score.done} of {score.of} done.</span>{run > 0 && ` ${run} good ${run === 1 ? "day" : "days"} in your current run.`}
          <span className="text-stone-500 dark:text-stone-400"> A good day is 60% of your habits. One miss keeps the run alive, two in a row end it.</span></p>
      </section>
      <FoodLog log={log} day={day} change={change} />
    </div>
    <p className="nook-card mt-4 p-4 text-sm sm:p-5"><span className="font-semibold">No time or no motivation?</span> Do the smallest version: a 10-minute walk and one high-protein meal. Keeping the habit going matters more than one perfect session.</p>
  </>;
}
