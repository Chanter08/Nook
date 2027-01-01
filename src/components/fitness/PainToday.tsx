import { ChevronRight, PersonStanding } from "lucide-react";
import { showDay } from "@/lib/fitness";
import { activePains, areaName, painAdvice } from "@/lib/pain";
import type { FitnessLog } from "@/types/fitness";
import type { OpenPain } from "@/components/fitness/viewProps";

const row = "flex min-h-14 w-full items-center gap-3 py-2.5 text-left";
/** One row when nothing hurts. Otherwise a row for each sore area. */
export default function PainToday({ log, onPain }: { log: FitnessLog; onPain: OpenPain }) {
  const pains = activePains(log, log.today);
  return <section className="nook-card mt-4 px-4 py-1 sm:px-5">
    <h3 className="sr-only">Pain</h3>
    <ul className="divide-y divide-line">
      {pains.map(active => <li key={active.id}><button type="button" onClick={() => onPain(active.id)} className={row}>
        <span className="min-w-0 flex-1"><span className="block font-medium">{areaName(active.id)}, {active.pain.v} out of 10</span>
          <span className="block text-sm text-stone-500 dark:text-stone-400">{painAdvice(active, log.today).title}{active.date !== log.today && `. Last updated ${showDay(active.date)}`}</span></span>
        <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-stone-400" /></button></li>)}
      <li><button type="button" onClick={() => onPain()} className={row}><PersonStanding size={24} aria-hidden="true" className="shrink-0 text-emerald-800 dark:text-emerald-300" />
        <span className="min-w-0 flex-1"><span className="block font-medium">{pains.length ? "Something else hurts" : "Any pain?"}</span>{!pains.length && <span className="block text-sm text-stone-500 dark:text-stone-400">Mark it on the body and see what to do next</span>}</span>
        <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-stone-400" /></button></li>
    </ul>
  </section>;
}
