import { areaName, painForSession, partNames } from "@/lib/pain";
import type { FitnessLog } from "@/types/fitness";
import type { OpenPain } from "@/components/fitness/viewProps";

/** Above a session: what the sore areas mean for the exercises in it. */
export default function PainNotice({ log, day, parts, onPain }: { log: FitnessLog; day: string; parts: string[]; onPain: OpenPain }) {
  const found = painForSession(log, day, parts);
  return <div className="mt-4">
    {found.length > 0 && <ul className="divide-y divide-line rounded-2xl bg-amber-50 px-4 text-sm text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">{found.map(({ active, advice, hits }) => {
      const all = partNames(hits);
      return <li key={active.id} className="flex items-center justify-between gap-3 py-2"><p className="min-w-0"><span className="font-semibold">{areaName(active.id)}, {active.pain.v} out of 10.</span>{" "}
        {advice.level === "now" ? "Don’t train. Get emergency help if you haven’t yet." : advice.level === "today" ? `Get medical advice first.${hits.length ? ` Leave out ${all}.` : ""}`
          : advice.level === "see" ? `Leave out ${all} until it’s checked.` : advice.level === "ease" ? `Go lighter on or skip ${all}.` : `Keep an eye on it during ${all}.`}</p>
        <button type="button" onClick={() => onPain(active.id)} aria-label={`Advice for ${areaName(active.id).toLowerCase()}`} className="min-h-11 shrink-0 px-2 font-semibold underline underline-offset-4">Advice</button></li>; })}</ul>}
    <button type="button" onClick={() => onPain()} className="min-h-11 text-sm font-medium text-emerald-800 dark:text-emerald-300">Something hurts</button>
  </div>;
}
