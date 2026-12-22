import { GradientProgress } from "@/components/ui/GradientProgress";
import { useEffect, useState } from "react";
import type { RecipeDetail } from "@/types/recipe";

interface Props {
  recipe: RecipeDetail;
  initialServings?: number;
  onClose: () => void;
  onFinish: (servings: number) => void;
}

export default function CookingMode({ recipe, initialServings, onClose, onFinish }: Props) {
  const base = recipe.servings && recipe.servings > 0 ? recipe.servings : 1;
  const [servings, setServings] = useState(initialServings ?? base);
  const [checked, setChecked] = useState<number[]>([]);
  const [step, setStep] = useState(-1);
  const [minutes, setMinutes] = useState("5");
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now);
  const [keepAwake, setKeepAwake] = useState(true);
  const [wakeStatus, setWakeStatus] = useState("Screen wake lock not active");
  const steps = [...recipe.steps].sort((a,b) => a.stepNumber - b.stepNumber);
  const remaining = deadline === null ? 0 : Math.max(0, Math.ceil((deadline - now) / 1000));
  const finishedTimer = deadline !== null && remaining === 0;
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, []);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = window.setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, []);
  useEffect(() => {
    let active = true;
    let lock: WakeLockSentinel | null = null;
    let requesting = false;
    async function acquire() {
      if (!active || !keepAwake || document.hidden || !("wakeLock" in navigator) || requesting || (lock && !lock.released)) return;
      requesting = true;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (!active) { await next.release(); return; }
        lock = next;
        setWakeStatus("Screen kept awake");
        next.addEventListener("release", () => { if (active) setWakeStatus("Wake lock released"); });
      } catch { if (active) setWakeStatus("Screen wake lock unavailable"); }
      finally { requesting = false; }
    }
    if (!keepAwake) setWakeStatus("Screen wake lock disabled");
    else if (!("wakeLock" in navigator)) setWakeStatus("Screen wake lock unsupported");
    else void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => { active = false; document.removeEventListener("visibilitychange", acquire); if (lock) void lock.release().catch(() => {}); };
  }, [keepAwake]);
  function close() {
    if ((checked.length > 0 || step >= 0 || deadline !== null) && !window.confirm("Exit cooking mode? Your checklist and timer will reset.")) return;
    onClose();
  }
  function next() {
    if (step < steps.length - 1) setStep(step + 1);
    else onFinish(servings);
  }
  return <section role="dialog" aria-modal="true" aria-label="Recipe cooking mode"
    className="fixed inset-0 z-[120] flex flex-col overflow-y-auto bg-white p-5 pt-[calc(env(safe-area-inset-top)+1rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)] dark:bg-stone-950"
    onKeyDown={event => { if (event.key === "Escape") close(); }}>
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5">
      <header className="flex items-start justify-between gap-3">
        <div><p className="text-sm text-emerald-700 dark:text-emerald-300">Cooking mode</p><h1 className="text-2xl font-semibold">{recipe.name}</h1></div>
        <button type="button" onClick={close} className="rounded-full bg-stone-100 px-4 py-2 text-sm dark:bg-white/10">Exit</button>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <label className="flex items-center gap-2">Servings
          <button type="button" disabled={servings <= 1} onClick={() => setServings(s => Math.max(1,s-1))} className="rounded-xl border px-3 py-2">−</button>
          <span className="min-w-6 text-center font-semibold">{servings}</span>
          <button type="button" disabled={servings >= 100} onClick={() => setServings(s => Math.min(100,s+1))} className="rounded-xl border px-3 py-2">+</button>
        </label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={keepAwake} onChange={e => setKeepAwake(e.target.checked)} /> Keep screen awake</label>
      </div>
      <p className="text-xs text-stone-500 dark:text-stone-400">{wakeStatus}. Ingredient amounts scale; quantities in written steps may need manual adjustment.</p>
      <GradientProgress label="Cooking progress" value={step+1} max={Math.max(1,steps.length)} valueText={step===-1?"Preparing ingredients":`Step ${step+1} of ${steps.length}`}/>
      {step === -1 ? <div>
        <h2 className="mb-3 text-xl font-semibold">Get your ingredients ready</h2>
        <p className="mb-3 text-sm text-stone-500 dark:text-stone-400">{checked.length} of {recipe.ingredients.length} ready</p>
        <div className="divide-y rounded-2xl border border-stone-200 dark:divide-white/10 dark:border-white/10">
          {recipe.ingredients.map(i => <label key={i.id} className="flex cursor-pointer items-start gap-3 p-4 text-base">
            <input type="checkbox" checked={checked.includes(i.id)} onChange={e => setChecked(old => e.target.checked ? [...old,i.id] : old.filter(id=>id!==i.id))} className="mt-1 h-5 w-5 accent-emerald-700" />
            <span className={checked.includes(i.id) ? "line-through opacity-60" : ""}>{i.name} <strong>{i.quantity === null ? "" : Number((i.quantity*servings/base).toFixed(2))} {i.unit ?? ""}</strong>{i.notes && <small className="block text-stone-500 dark:text-stone-400">{i.notes}</small>}</span>
          </label>)}
        </div>
      </div> : <div className="flex-1 rounded-3xl bg-stone-100 p-6 dark:bg-white/5">
        <p className="mb-3 text-sm font-medium text-emerald-700 dark:text-emerald-300">Step {step+1} of {steps.length}</p>
        <p className="text-xl leading-relaxed sm:text-2xl">{steps[step]?.instruction}</p>
      </div>}
      <details className="rounded-2xl border border-stone-200 p-4 dark:border-white/10" open={deadline !== null || undefined}>
        <summary className="cursor-pointer font-semibold">Kitchen timer {deadline !== null && "· "+Math.floor(remaining/60)+":"+String(remaining%60).padStart(2,"0")}</summary>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="text-sm">Minutes <input type="number" min="0.1" max="1440" step="0.1" value={minutes} onChange={e=>setMinutes(e.target.value)} className="w-24 rounded-xl border bg-transparent p-2" /></label>
          <button type="button" disabled={!Number.isFinite(Number(minutes)) || Number(minutes)<=0 || Number(minutes)>1440} onClick={()=>{const time=Date.now();setNow(time);setDeadline(time+Number(minutes)*60000);}} className="rounded-xl bg-emerald-800 px-3 py-2 text-white">Start</button>
          {deadline !== null && <button type="button" onClick={()=>setDeadline(null)} className="rounded-xl border px-3 py-2">Reset</button>}
          {finishedTimer && <strong role="alert" className="text-amber-700 dark:text-amber-300">Time is up!</strong>}
        </div>
        <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">The timer continues by elapsed time while this screen is open. No background alarm is guaranteed.</p>
      </details>
      <footer className="mt-auto flex gap-3">
        <button type="button" disabled={step < 0} onClick={()=>setStep(s=>s-1)} className="flex-1 rounded-2xl border p-4 font-medium disabled:opacity-40">Back</button>
        <button type="button" onClick={next} className="flex-[2] rounded-2xl bg-emerald-800 p-4 font-semibold text-white">{step===-1 && steps.length>0 ? "Start cooking" : step<steps.length-1 ? "Next step" : "Finish & review pantry"}</button>
      </footer>
    </div>
  </section>;
}
