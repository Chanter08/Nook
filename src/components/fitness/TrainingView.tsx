import { lazy, Suspense, useState } from "react";
import { BookOpen, Check, ChevronDown } from "lucide-react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import DayPicker from "@/components/fitness/DayPicker";
import NumberField from "@/components/fitness/NumberField";
import PainNotice from "@/components/fitness/PainNotice";
import { cardioGoal, dayOf, liftAdvice, phaseOf, sessionOn, showDay, showPace, weekNumber } from "@/lib/fitness";
import { exercises, phases, sessionIds, sessions, weekSchedule } from "@/lib/fitnessPlan";
import type { KneeState } from "@/types/fitness";
import type { FitnessViewProps, OpenPain } from "@/components/fitness/viewProps";

// A separate file with all the how-to text. The service worker stores it for offline use.
const ExerciseGuides = lazy(() => import("@/components/fitness/ExerciseGuides"));

const kneeChoices: [KneeState, string][] = [["ok", "Fine"], ["sore", "Sore, 4+ out of 10"], ["bad", "Swollen or gave way"]];
const pill = (on: boolean) => "min-h-11 rounded-full px-4 text-sm font-medium " + (on ? "nook-primary" : "nook-fill");

export default function TrainingView({ log, day, onDay, change, onPain }: FitnessViewProps & { onPain: OpenPain }) {
  const id = sessionOn(log, day), session = sessions[id], data = dayOf(log, day).s ?? {}, knee = log.profile.knee === true;
  const started = day >= log.profile.startDate, week = Math.max(1, weekNumber(log, day)), phase = phaseOf(week), cardio = session.cardio ? cardioGoal(log, id, week) : null;
  // Every entry also fixes the session on that day, so a later change to the schedule cannot rewrite it.
  const save = (changes: Record<string, unknown>) => change(day, { "s.t": id, ...changes });

  // The open guide is in the address, so the phone's back button closes it instead of leaving the workout.
  const [params] = useSearchParams(), location = useLocation(), navigate = useNavigate(), shown = params.get("guide");
  const [choosing, setChoosing] = useState(false);
  const trail = (location.state as { guides?: string[] } | null)?.guides ?? [];
  const showGuide = (next: string) => navigate({ search: new URLSearchParams({ view: "training", guide: next }).toString() }, { state: { guides: [...trail, next] } });
  const closeGuides = () => trail.length ? navigate(-trail.length) : navigate({ search: "?view=training" }, { replace: true });

  return <>
    {shown && <Suspense fallback={null}><ExerciseGuides shown={shown} fromList={trail.slice(0, -1).includes("list")} knee={knee} onOpen={showGuide} onBack={() => navigate(-1)} onClose={closeGuides} /></Suspense>}
    <DayPicker day={day} today={log.today} onChange={onDay} />
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start">
      <section className="nook-card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-1"><h3 className="text-lg font-semibold">{session.name}</h3>
            <button type="button" aria-expanded={choosing} aria-label="Change session" onClick={() => setChoosing(!choosing)} className="inline-flex min-h-11 items-center gap-0.5 px-2 text-sm font-medium text-emerald-800 dark:text-emerald-300">Change<ChevronDown size={16} aria-hidden="true" className={choosing ? "rotate-180" : ""} /></button></div>
          <p className="shrink-0 text-sm text-stone-500 dark:text-stone-400">{session.lifts ? `${session.lifts.filter(x => data.ex?.[x]?.ok).length} of ${session.lifts.length} done` : started ? `Week ${week}, ${phase.name.toLowerCase()}` : ""}</p>
        </div>
        {choosing && <div role="group" aria-label="Choose the session" className="mt-2 flex flex-wrap gap-2">
          {sessionIds.map(x => <button key={x} type="button" aria-pressed={x === id} onClick={() => { setChoosing(false); change(day, { "s.t": x, "s.done": null, "h.move": null }); }} className={pill(x === id)}>{sessions[x].name}</button>)}
        </div>}

        {id !== "rest" && <PainNotice log={log} day={day} parts={session.lifts ?? [id]} onPain={onPain} />}
        {session.lifts && <>
          <p className="mt-4 text-[15px]"><span className="font-semibold">Week {week}, {phase.name.toLowerCase()}.</span> {phase.tip}</p>
          <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">Warm up with 5 minutes on the bike, then one light set of each lift. Rest 90 seconds between sets. Log your working weight and the reps of your weakest set.</p>
          <ul key={day + id} className="mt-3 divide-y divide-line border-t border-line">
            {session.lifts.map(x => {
              const exercise = exercises[x], lift = data.ex?.[x] ?? {}, unit = exercise.seconds ? " s" : "";
              return <li key={x} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_3rem] items-end gap-x-2.5 gap-y-2.5 py-4 sm:grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_3rem]">
                <div className="col-span-3 self-start sm:col-span-1">
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="font-semibold">{exercise.name}</h4>
                    <button type="button" aria-label={"How to do " + exercise.name} onClick={() => showGuide(x)} className="-my-2.5 inline-flex min-h-11 shrink-0 items-center gap-1.5 pl-2 text-[15px] font-medium text-emerald-800 dark:text-emerald-300"><BookOpen size={17} aria-hidden="true" />How to</button>
                  </div>
                  <p className="mt-0.5 text-[15px]"><span className="font-medium">{phase.sets} sets of {exercise.reps[0]}–{exercise.reps[1]}{unit}.</span> {liftAdvice(log, x, day)}</p>
                  <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">{exercise.cue}{knee && exercise.swap && ` Knee swap: ${exercise.swap}.`}</p>
                </div>
                {exercise.seconds ? <span /> : <NumberField label="kg" accessibleLabel={exercise.name + ", kg"} name="kg" value={lift.kg} onSave={kg => save({ [`s.ex.${x}.kg`]: kg })} />}
                <NumberField label={exercise.seconds ? "Seconds" : "Reps"} accessibleLabel={`${exercise.name}, ${exercise.seconds ? "seconds" : "reps"}`} name="r" integer value={lift.r} onSave={r => save({ [`s.ex.${x}.r`]: r })} />
                <button type="button" aria-pressed={lift.ok === true} aria-label={exercise.name + " done"} onClick={() => save({ [`s.ex.${x}.ok`]: !lift.ok })}
                  className={"flex h-12 w-12 items-center justify-center rounded-full " + (lift.ok ? "bg-emerald-900 text-white" : "border-[1.5px] border-stone-400 text-stone-500 dark:text-stone-400")}><Check size={22} strokeWidth={2.6} /></button>
              </li>;
            })}
          </ul>
        </>}
        {cardio && <div key={day + id} className="mt-4">
          <p className="text-[15px]"><span className="font-semibold">{cardio.goal}</span> {cardio.tip}</p>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <NumberField label="Minutes" name="min" value={data.min} onSave={min => save({ "s.min": min })} />
            <NumberField label="Distance, km" name="km" value={data.km} onSave={km => save({ "s.km": km })} />
          </div>
          {data.min && data.km ? <p className="mt-2 text-sm">Pace: <span className="font-semibold">{showPace(data.min / data.km)} per km</span></p> : null}
        </div>}
        <button type="button" onClick={() => showGuide("list")} className={"nook-fill flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium " + (session.lifts ? "" : "mt-4")}><BookOpen size={18} aria-hidden="true" />Look up another exercise</button>
        {id === "rest" ? <p className="mt-4 text-[15px]">Muscle is built on rest days. Get your steps in and eat your protein.{!started && ` Training starts ${showDay(log.profile.startDate)}, or pick a session above to start early.`}</p> : <>
          {knee && <div className="mt-5">
            <h4 id="knee-question" className="font-semibold">How was the knee?</h4>
            <div role="group" aria-labelledby="knee-question" className="mt-2 flex flex-wrap gap-2">
              {kneeChoices.map(([value, label]) => <button key={value} type="button" aria-pressed={data.knee === value} onClick={() => save({ "s.knee": data.knee === value ? null : value })} className={pill(data.knee === value)}>{label}</button>)}</div>
            {data.knee === "sore" && <p role="status" className="mt-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">Next session use the knee swaps and skip the run. Upper body carries on as normal.</p>}
            {data.knee === "bad" && <p role="alert" className="mt-3 rounded-2xl bg-red-700 p-4 text-sm font-medium text-white">Stop leg work and running now. Get it checked by a physio or doctor before you load it again. If you cannot put weight on it or straighten it, get seen today.</p>}
          </div>}
          {data.done && <p className="mt-5 flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-300"><Check size={20} strokeWidth={3} aria-hidden="true" />Session finished</p>}
          <button type="button" onClick={() => save({ "s.done": !data.done, "h.move": null })} className={"mt-4 min-h-12 w-full rounded-full px-6 font-medium sm:w-auto sm:min-w-52 " + (data.done ? "nook-fill" : "nook-primary")}>{data.done ? "Undo finish" : "Finish session"}</button>
        </>}
      </section>

      <div className="grid gap-4">
        {knee && <section className="nook-card p-4 sm:p-5">
          <h3 className="text-lg font-semibold">Knee rules</h3>
          <p className="mt-1 text-sm">An unstable knee usually copes with straight-line work. Twisting, pivoting and landing are what make it give way.</p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm marker:text-emerald-700 dark:marker:text-emerald-400">
            <li>No jumps, sprints, football, basketball or squash.</li><li>No heavy leg extensions unless a physio clears them.</li><li>Hamstrings every week, no exceptions.</li>
            <li>Any swelling by the next morning means you did too much.</li><li>If it swells or gives way, stop leg work and running until it is checked.</li><li>See a physio in the first month. A strength test between legs shows what the knee can take.</li>
          </ul>
        </section>}
        <section className="nook-card p-4 sm:p-5">
          <h3 className="text-lg font-semibold">Your week</h3>
          <ul className="mt-1 divide-y divide-line text-[15px]">{[1, 2, 3, 4, 5, 6, 0].map(x => <li key={x} className="flex justify-between gap-3 py-2"><span>{["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][x]}</span><span className="font-medium">{sessions[weekSchedule[x]].name}</span></li>)}</ul>
          <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">Life happens: pick another session on the day, but keep a day between gym sessions.</p>
        </section>
        <section className="nook-card p-4 sm:p-5">
          <h3 className="text-lg font-semibold">12 weeks</h3>
          <ol className="mt-1 divide-y divide-line text-[15px]">{phases.map(x => { const now = started && x === phase; return <li key={x.name} aria-current={now ? "step" : undefined} className={"flex justify-between gap-3 py-2 " + (now ? "font-semibold text-emerald-800 dark:text-emerald-300" : "")}>
            <span>{x.name}</span><span className="tabular-nums">Week {x.from === x.to ? x.from : `${x.from}–${x.to}`}</span></li>; })}</ol>
        </section>
      </div>
    </div>
  </>;
}
