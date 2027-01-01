import { useEffect, useRef } from "react";
import EmergencyNote from "@/components/fitness/EmergencyNote";
import { showDay } from "@/lib/fitness";
import { areaName, describePain, painAdvice, painHistory, type ActivePain, type PainLevel } from "@/lib/pain";
import type { FitnessLog } from "@/types/fitness";

const tone: Record<PainLevel, string> = { now: "", today: "bg-red-50 text-red-900 dark:bg-red-400/10 dark:text-red-200", see: "bg-amber-50 text-amber-900 dark:bg-amber-400/10 dark:text-amber-200",
  ease: "bg-amber-50 text-amber-900 dark:bg-amber-400/10 dark:text-amber-200", ok: "bg-emerald-50 text-emerald-950 dark:bg-emerald-400/10 dark:text-emerald-300" };
const Points = ({ title, items }: { title: string; items: string[] }) => items.length ? <><h3 className="mt-5 font-semibold">{title}</h3>
  <ul className="mt-1.5 list-disc space-y-1.5 pl-5 text-[15px] marker:text-stone-400">{items.map(item => <li key={item}>{item}</li>)}</ul></> : null;

export default function PainResult({ log, active, onUpdate, onGone, onChecked, onDone }: { log: FitnessLog; active: ActivePain; onUpdate: () => void; onGone: () => void; onChecked: () => void; onDone: () => void }) {
  const advice = painAdvice(active, log.today), history = painHistory(log, active.id, active.since), { pain } = active;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  return <section className="nook-card max-w-2xl p-4 sm:p-5">
    <h2 tabIndex={-1} ref={heading} className="text-xl font-semibold outline-none">{areaName(active.id)}</h2>
    <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">{describePain(pain)}{active.date !== log.today && `. Logged ${showDay(active.date)}`}</p>
    {advice.level === "now" ? <EmergencyNote className="mt-4" /> : <div className={"mt-4 rounded-2xl p-4 " + tone[advice.level]}><p className="text-lg font-semibold">{advice.title}</p><p className="mt-1 text-[15px]">{advice.text}</p></div>}
    {advice.signs.length > 0 && <Points title={pain.w?.length ? "You ticked" : "You ticked earlier"} items={advice.signs.map(sign => sign.text)} />}
    <h3 className="mt-5 font-semibold">Training</h3><p className="mt-1 text-[15px]">{advice.training}</p>
    <Points title="At home" items={advice.care} />
    <Points title="See a doctor or physio if" items={advice.check} />
    {pain.n && <><h3 className="mt-5 font-semibold">Your note</h3><p className="mt-1 whitespace-pre-wrap break-words text-[15px]">{pain.n}</p></>}
    {history.length > 1 && <details className="mt-4"><summary className="flex min-h-11 items-center text-sm font-medium text-emerald-800 dark:text-emerald-300">Since {showDay(active.since, { day: "numeric", month: "short" })}</summary>
      <ul className="divide-y divide-line text-[15px]">{history.map(entry => <li key={entry.date} className="flex justify-between gap-3 py-2"><span>{showDay(entry.date)}</span><span className="font-medium tabular-nums">{entry.pain.v} out of 10</span></li>)}</ul></details>}
    <div className="mt-6 flex flex-wrap gap-2">
      <button type="button" onClick={onDone} className="nook-primary min-h-11 rounded-full px-6 text-sm font-medium">Done</button>
      <button type="button" onClick={onUpdate} className="nook-fill min-h-11 rounded-full px-5 text-sm font-medium">Update it</button>
      {active.open.length ? <button type="button" onClick={onChecked} className="nook-fill min-h-11 rounded-full px-5 text-sm font-medium">A doctor or physio checked it</button>
        : <button type="button" onClick={onGone} className="nook-fill min-h-11 rounded-full px-5 text-sm font-medium">It’s gone</button>}
    </div>
    <p className="mt-5 border-t border-line pt-3 text-[13px] text-stone-500 dark:text-stone-400">General guidance, not a diagnosis. If you’re worried, ask a doctor or physio whatever this page says. Based on {advice.sources.map((source, i) => <span key={source.url}>{i > 0 && (i === advice.sources.length - 1 ? " and " : ", ")}<a href={source.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">{source.label}</a></span>)}.</p>
  </section>;
}
