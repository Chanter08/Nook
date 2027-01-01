import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { getWorkouts, importWorkouts, removeWorkouts } from "@/api/workouts";
import { exerciseByName } from "@/lib/exerciseCatalogue";
import { dayKey, showDay } from "@/lib/fitness";
import { dumbbellExample, halveDumbbells, readHevy } from "@/lib/hevyImport";
import { currentFitnessUser } from "@/lib/offlineFitness";
import type { Workout } from "@/types/workouts";

const quiet = "text-sm text-stone-500 dark:text-stone-400";
const count = (n: number, one: string) => `${n.toLocaleString("en-GB")} ${one}${n === 1 ? "" : "s"}`;
const showDate = (workout: Workout) => showDay(workout.start.slice(0, 10), { day: "numeric", month: "short", year: "numeric" });

/** Brings in the workouts exported from Hevy. Shows what it found before saving anything. */
export default function ImportHevy() {
  const [saved, setSaved] = useState<number | null>(null), [found, setFound] = useState<ReturnType<typeof readHevy> | null>(null);
  const [halve, setHalve] = useState(false), [busy, setBusy] = useState(false), [asking, setAsking] = useState(false), [note, setNote] = useState(""), [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { getWorkouts().then(list => setSaved(list.length)).catch(() => {}); }, []);

  async function choose(file: File | undefined) {
    if (!file) return;
    setFound(null); setNote(""); setError("");
    try { setFound(readHevy(await file.text(), dayKey())); } catch (cause) { setError(cause instanceof Error ? cause.message : "That file couldn't be read."); }
    // Lets the same file be chosen again.
    if (input.current) input.current.value = "";
  }
  async function run(work: (user: string) => Promise<void>, done: string, problem: string) {
    const user = currentFitnessUser();
    if (!user) return setError(problem);
    setBusy(true); setError(""); setNote("");
    try { await work(user); setSaved((await getWorkouts()).length); setFound(null); setNote(done); }
    catch { setError(problem); }
    finally { setBusy(false); setAsking(false); }
  }
  const unknown = found ? [...new Set(found.workouts.flatMap(x => x.exercises.map(y => y.name)))].filter(name => !exerciseByName(name)) : [];

  const example = found && dumbbellExample(found.workouts);

  return <details className="nook-card p-4 sm:px-5">
    <summary className="flex min-h-11 items-center font-semibold">Bring in Hevy workouts</summary>
    <p className={quiet}>In Hevy, open Profile, Settings, Export &amp; Import Data, Export Data, then Export Workouts. Choose that file here. Exporting again later only adds what is new.</p>
    <p className={"mt-2 " + quiet}>Only you can see these workouts, also when you share your log. Your notes stay in Hevy.</p>
    <input ref={input} type="file" accept=".csv,text/csv,text/comma-separated-values,application/vnd.ms-excel" tabIndex={-1} aria-hidden="true" className="sr-only" onChange={event => void choose(event.target.files?.[0])} />
    {found ? <div className="mt-3">
      <p className="text-[15px]">{count(found.workouts.length, "workout")}, {found.workouts.length > 1 ? `${showDate(found.workouts[0])} to ${showDate(found.workouts.at(-1)!)}` : showDate(found.workouts[0])}.</p>
      {found.skipped > 0 && <p className={"mt-1 " + quiet}>{count(found.skipped, "row")} without a usable date or result {found.skipped === 1 ? "is" : "are"} left out.</p>}
      {unknown.length > 0 && <details><summary className="flex min-h-11 items-center text-sm font-medium text-emerald-800 dark:text-emerald-300">{count(unknown.length, "exercise")} Nook doesn't know</summary>
        <p className={quiet}>They come in under their own name, but don't count towards a muscle: {unknown.join(", ")}.</p></details>}
      {example && <label className="mt-2 flex min-h-11 items-center justify-between gap-4 text-[15px]"><span className="min-w-0">I logged both dumbbells together
        <span className={"block " + quiet}>Nook counts one dumbbell. {example.name}: {halve ? `${example.kg} kg becomes ${Number((example.kg / 2).toFixed(2))} kg in each hand.` : `${example.kg} kg in each hand.`}</span></span>
        <input type="checkbox" className="nook-switch" checked={halve} disabled={busy} onChange={event => setHalve(event.target.checked)} /></label>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => void run(user => importWorkouts(user, halve ? halveDumbbells(found.workouts) : found.workouts), "Your workouts are in.", "Not everything was saved. Check your connection to Nook and try again; nothing will be added twice.")} className="nook-primary min-h-11 rounded-full px-5 text-sm font-medium disabled:opacity-50">{busy ? "Bringing them in…" : "Bring them in"}</button>
        <button type="button" disabled={busy} onClick={() => setFound(null)} className="nook-fill min-h-11 rounded-full px-5 text-sm font-medium">Cancel</button></div>
    </div> : <button type="button" disabled={busy} onClick={() => input.current?.click()} className="nook-fill mt-3 min-h-11 rounded-full px-5 text-sm font-medium">Choose the Hevy file</button>}
    {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
    <p role="status" className={note ? "mt-3 text-sm" : ""}>{note}</p>
    {!!saved && !found && <div className="mt-3 border-t border-line pt-2">
      <p className="text-sm">{count(saved, "workout")} from Hevy in Nook. <Link to="/fitness?view=progress" className="inline-flex min-h-11 items-center font-medium text-emerald-800 underline underline-offset-4 dark:text-emerald-300">See what you can do</Link></p>
      {asking ? <div className="flex flex-wrap items-center gap-2"><p className="w-full text-sm">Remove all of them from Nook? Your Hevy account doesn't change.</p>
        <button type="button" disabled={busy} onClick={() => void run(removeWorkouts, "The Hevy workouts are removed.", "They weren't removed. Check your connection to Nook and try again.")} className="min-h-11 rounded-full bg-red-700 px-5 text-sm font-medium text-white disabled:opacity-50">Remove</button>
        <button type="button" disabled={busy} onClick={() => setAsking(false)} className="nook-fill min-h-11 rounded-full px-5 text-sm font-medium">Keep</button></div>
        : <button type="button" onClick={() => setAsking(true)} className="min-h-11 text-sm font-medium text-red-700 dark:text-red-300">Remove them</button>}</div>}
  </details>;
}
