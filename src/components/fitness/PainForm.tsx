import { useEffect, useRef, useState } from "react";
import EmergencyNote from "@/components/fitness/EmergencyNote";
import { areaName, feels, signsOf, starts, type ActivePain } from "@/lib/pain";
import type { Mark } from "@/lib/bodyMap";
import type { Pain, PainFeel, PainStart } from "@/types/fitness";

const pill = (on: boolean) => "min-h-11 rounded-full px-4 text-sm font-medium " + (on ? "nook-primary" : "nook-fill");
const question = "text-base font-semibold";

/** Warning signs come first, because they decide whether the rest matters. */
export default function PainForm({ mark, active, onSave, onMove }: { mark: Mark; active?: ActivePain; onSave: (pain: Pain) => void; onMove: () => void }) {
  const was = active?.pain, signs = signsOf(mark.id);
  const [ticked, setTicked] = useState<string[]>([]), [score, setScore] = useState(0), [feel, setFeel] = useState<PainFeel | undefined>(was?.t), [start, setStart] = useState<PainStart | undefined>(was?.o);
  const [note, setNote] = useState(was?.n ?? ""), [checked, setChecked] = useState(was?.c === true), [missing, setMissing] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null), urgent = useRef<HTMLDivElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const emergency = signs.some(sign => sign.level === "now" && ticked.includes(sign.id));
  useEffect(() => { if (emergency) urgent.current?.scrollIntoView({ block: "nearest" }); }, [emergency]);
  function save() {
    if (!score) { setMissing(true); document.getElementById("pain-score")?.scrollIntoView({ block: "center" }); return; }
    const text = note.trim();
    onSave({ v: score, ...(feel && { t: feel }), ...(start && { o: start }), ...(ticked.length && { w: ticked }), ...(checked && { c: true }), ...(text && { n: text }), x: mark.x, y: mark.y, ...(mark.back && { b: true }) });
  }
  return <section className="nook-card max-w-2xl p-4 sm:p-5">
    <div className="flex items-center justify-between gap-3">
      <h2 tabIndex={-1} ref={heading} className="min-w-0 text-xl font-semibold outline-none">{areaName(mark.id)}{mark.back && mark.id.startsWith("knee") ? ", at the back" : ""}</h2>
      <button type="button" onClick={onMove} className="min-h-11 shrink-0 px-2 text-sm font-medium text-emerald-800 dark:text-emerald-300">Change the spot</button>
    </div>

    <fieldset className="mt-3"><legend className={question}>Is any of this true right now?</legend>
      <ul className="mt-1 divide-y divide-line">{signs.map(sign => <li key={sign.id}><label className="flex min-h-12 cursor-pointer items-center gap-3 py-2 text-[15px]">
        <input type="checkbox" checked={ticked.includes(sign.id)} onChange={event => { if (event.target.checked) setChecked(false); setTicked(event.target.checked ? [...ticked, sign.id] : ticked.filter(id => id !== sign.id)); }} /><span className="min-w-0">{sign.text}</span></label></li>)}</ul>
      <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">None of these? Leave them empty.</p>
    </fieldset>
    <div ref={urgent} aria-live="assertive" className="scroll-mb-28">{emergency && <EmergencyNote className="mt-3" />}</div>

    <fieldset id="pain-score" className="mt-6"><legend className={question}>How bad is it, from 1 to 10?</legend>
      <div className="mt-2 grid grid-cols-5 gap-2 sm:grid-cols-10">{Array.from({ length: 10 }, (_, i) => i + 1).map(n => <button key={n} type="button" aria-pressed={score === n} onClick={() => { setScore(n); setMissing(false); }}
        className={"h-12 rounded-xl text-lg font-semibold tabular-nums " + (score === n ? "nook-primary" : "nook-fill")}>{n}</button>)}</div>
      <p className="mt-2 flex justify-between text-[13px] text-stone-500 dark:text-stone-400"><span>1, barely there</span><span>10, the worst you can imagine</span></p>
      {was && <p className="mt-1 text-sm">Last time: {was.v}.</p>}
      {missing && <p role="alert" className="mt-1 text-sm text-red-700 dark:text-red-300">Pick a number first.</p>}
    </fieldset>

    <fieldset className="mt-6"><legend className={question}>What does it feel like?</legend>
      <div className="mt-2 flex flex-wrap gap-2">{feels.map(([value, label]) => <button key={value} type="button" aria-pressed={feel === value} onClick={() => setFeel(feel === value ? undefined : value)} className={pill(feel === value)}>{label}</button>)}</div></fieldset>
    <fieldset className="mt-6"><legend className={question}>How did it start?</legend>
      <div className="mt-2 flex flex-wrap gap-2">{starts.map(([value, label]) => <button key={value} type="button" aria-pressed={start === value} onClick={() => setStart(start === value ? undefined : value)} className={pill(start === value)}>{label}</button>)}</div></fieldset>

    <label className={"mt-6 block " + question}>Describe it
      <textarea value={note} maxLength={300} rows={3} onChange={event => setNote(event.target.value)} placeholder="Where exactly, what sets it off, what helps" className="nook-field mt-2 block w-full rounded-xl px-3 py-2.5 font-normal" /></label>
    {(active?.open.length || was?.c) && <label className="mt-4 flex min-h-11 items-center justify-between gap-4 text-[15px]">A doctor or physio has checked this<input type="checkbox" className="nook-switch" checked={checked} onChange={event => setChecked(event.target.checked)} /></label>}
    <button type="button" onClick={save} className="nook-primary mt-5 min-h-12 w-full rounded-full px-6 font-medium sm:w-auto sm:min-w-52">Save and see what to do</button>
  </section>;
}
