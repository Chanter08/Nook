import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import BodyMap from "@/components/fitness/BodyMap";
import PainForm from "@/components/fitness/PainForm";
import PainResult from "@/components/fitness/PainResult";
import { markFor, spotIn, type Mark } from "@/lib/bodyMap";
import { activePains, areaIds, areaName, describePain, isArea, painAdvice } from "@/lib/pain";
import type { FitnessLog, Pain } from "@/types/fitness";
import type { FitnessViewProps } from "@/components/fitness/viewProps";

/** Three steps: mark the spot, describe it, see what to do. The area in the address opens one that already hurts. */
export default function PainView({ log, change, area, back }: { log: FitnessLog; change: FitnessViewProps["change"]; area: string | null; back: "today" | "training" }) {
  const [, setParams] = useSearchParams(), { today } = log, pains = activePains(log, today);
  const open = pains.find(active => active.id === area);
  const [behind, setBehind] = useState(false), [mark, setMark] = useState<Mark | null>(null), [editing, setEditing] = useState(false), [gone, setGone] = useState("");
  const step = editing && mark ? "form" : open ? "result" : "map";
  useEffect(() => { window.scrollTo({ top: 0 }); }, [step]);

  const go = (next?: string) => setParams({ view: "pain", from: back, ...(next ? { area: next } : {}) }, { replace: true });
  const save = (id: string, pain: Pain) => change(today, { ["pain." + id]: pain });
  const leave = () => setParams(back === "today" ? {} : { view: back });
  const toMap = () => { setEditing(false); setMark(null); go(); };
  function pick(next: Mark) { setGone(""); setMark(next); setBehind(next.back); }
  const existing = mark && pains.find(active => active.id === mark.id);

  return <div className="mt-1">
    <button type="button" onClick={step === "map" ? leave : step === "form" && open ? () => setEditing(false) : toMap} className="-ml-1.5 mb-2 inline-flex min-h-11 items-center gap-0.5 pr-3 text-[17px] text-emerald-800 dark:text-emerald-300">
      <ChevronLeft size={24} aria-hidden="true" />{step === "map" ? back === "today" ? "Today" : "Training" : step === "form" && open ? areaName(open.id) : "Body"}</button>

    {step === "form" && mark && <PainForm key={mark.id} mark={mark} active={existing ?? undefined} onMove={() => { setEditing(false); go(); }} onSave={pain => { save(mark.id, pain); setEditing(false); setMark(null); go(mark.id); }} />}
    {step === "result" && open && <PainResult log={log} active={open} onDone={leave} onUpdate={() => { setMark(markFor(open.id, open.pain)); setEditing(true); }}
      onChecked={() => save(open.id, { ...open.pain, w: [], c: true })} onGone={() => { save(open.id, { v: 0 }); setGone(areaName(open.id)); toMap(); }} />}
    {step === "map" && <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start">
      <section className="nook-card p-4 sm:p-5">
        <h2 className="text-xl font-semibold">Where does it hurt?</h2>
        <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">Tap the exact spot. Only you can see what you mark.</p>
        <div role="group" aria-label="Side of the body" className="nook-segmented mx-auto mt-3 max-w-xs">{[false, true].map(value => <button key={String(value)} type="button" aria-pressed={behind === value} onClick={() => { setBehind(value); setMark(null); }}>{value ? "Back" : "Front"}</button>)}</div>
        {/* Above the drawing, so the next step is never under the tab bar. */}
        <div className="mt-3 flex min-h-12 items-center justify-between gap-3">
          <p role="status" className="min-w-0 text-[17px] font-semibold">{mark ? areaName(mark.id) : <span className="text-[15px] font-normal text-stone-500 dark:text-stone-400">{gone ? `${gone} marked as gone.` : "Nothing marked yet"}</span>}</p>
          <button type="button" disabled={!mark} onClick={() => setEditing(true)} className="nook-primary min-h-12 shrink-0 rounded-full px-6 font-medium disabled:opacity-40">Describe it</button>
        </div>
        <div className="mt-3"><BodyMap back={behind} pains={pains} picked={mark} onPick={pick} /></div>
        <label className="mt-3 block text-[13px] font-medium text-stone-500 dark:text-stone-400">Or choose from a list
          <select value={mark?.id ?? ""} onChange={event => { const id = event.target.value; if (isArea(id)) pick(spotIn(behind ? "back" : "front", id) ? { ...markFor(id, { v: 1, b: behind }) } : markFor(id)); }} className="nook-field mt-1 h-12 w-full rounded-xl px-3">
            <option value="">Choose</option>{areaIds.map(id => <option key={id} value={id}>{areaName(id)}</option>)}</select></label>
      </section>
      <section className="nook-card p-4 sm:p-5">
        <h2 className="text-lg font-semibold">Hurting now</h2>
        {pains.length ? <ul className="mt-1 divide-y divide-line">{pains.map(active => <li key={active.id}><button type="button" onClick={() => go(active.id)} className="flex min-h-14 w-full items-center gap-3 py-2.5 text-left">
          <span className="min-w-0 flex-1"><span className="block font-medium">{areaName(active.id)}</span><span className="block text-sm text-stone-500 dark:text-stone-400">{describePain(active.pain)}</span><span className="block text-sm font-medium">{painAdvice(active, today).title}</span></span>
          <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-stone-400" /></button></li>)}</ul>
          : <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">Nothing. What you mark stays here until you say it has gone.</p>}
      </section>
    </div>}
  </div>;
}
