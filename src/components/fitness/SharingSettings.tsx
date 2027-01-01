import { useState } from "react";
import { Link } from "react-router-dom";
import { getFitnessPeople, shareFitness } from "@/api/fitness";
import type { FitnessPerson } from "@/types/fitness";

/** Who else may read this log. Saved straight to Nook, never queued, so the switch always tells the truth. */
export default function SharingSettings({ people, onChange }: { people: FitnessPerson[] | null; onChange: (people: FitnessPerson[]) => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function toggle(person: FitnessPerson) {
    setBusy(true); setError("");
    try { await shareFitness(person.id, !person.canSeeMine); onChange(await getFitnessPeople()); }
    catch { setError("That wasn't changed. Check your connection to Nook and try again."); }
    finally { setBusy(false); }
  }
  return <section className="nook-card p-4 sm:p-5">
    <h2 className="text-lg font-semibold">Who can see this</h2>
    <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">Only you, unless you switch someone on. They can then see your weight, food, workouts and targets, but can't change anything. Pain notes are never shared.</p>
    {people === null ? <p className="mt-3 text-sm">Connect to Nook to see or change this.</p>
      : people.length === 0 ? <p className="mt-3 text-sm">Nobody else is in your household yet. <Link to="/household" className="font-medium text-emerald-800 underline underline-offset-4 dark:text-emerald-300">Invite someone</Link></p>
      : <ul className="mt-2 divide-y divide-line">{people.map(person => <li key={person.id}><label className="flex min-h-12 items-center justify-between gap-4 text-[15px]"><span className="min-w-0 break-words">{person.name}</span>
        <input type="checkbox" className="nook-switch" aria-label={`Share my fitness log with ${person.name}`} checked={person.canSeeMine} disabled={busy} onChange={() => void toggle(person)} /></label></li>)}</ul>}
    {error && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
  </section>;
}
