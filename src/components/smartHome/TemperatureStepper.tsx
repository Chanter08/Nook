import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import type { SmartClimate } from "@/api/smartHome";
import { nudgeTemperature } from "@/lib/climate";

const button = "flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white text-emerald-900 transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40 dark:border-white/10 dark:bg-stone-800 dark:text-emerald-100 dark:hover:bg-stone-700";

/** Taps add up for a moment and are then sent as one change, because each change takes seconds to confirm. */
export default function TemperatureStepper({ device, disabled, onChange }: { device: SmartClimate; disabled: boolean; onChange: (temperature: number) => void }) {
  const [draft, setDraft] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const waiting = useRef<number | null>(null);
  const send = useRef(onChange);
  useEffect(() => { send.current = onChange; });
  const flush = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    const value = waiting.current;
    waiting.current = null;
    if (value !== null) send.current(value);
  };
  // Leaving the screen sends what was already chosen instead of losing it.
  useEffect(() => () => flush(), []);

  const target = device.targetTemperature;
  if (target === null) return null;
  const value = draft ?? target;
  function nudge(direction: 1 | -1) {
    const next = nudgeTemperature(device, waiting.current ?? value, direction);
    waiting.current = next === target ? null : next;
    setDraft(next);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => { flush(); setDraft(null); }, 700);
  }
  return <div role="group" aria-label={"Target temperature, " + device.name} className="flex items-center justify-center gap-5">
    <button type="button" className={button} aria-label={"Lower " + device.name + " temperature"} disabled={disabled || nudgeTemperature(device, value, -1) >= value} onClick={() => nudge(-1)}><Minus size={19} /></button>
    <span aria-live="polite" className="min-w-20 text-center text-2xl font-semibold tabular-nums tracking-tight text-emerald-950 dark:text-emerald-100">{value}<span className="text-base">{device.temperatureUnit}</span></span>
    <button type="button" className={button} aria-label={"Raise " + device.name + " temperature"} disabled={disabled || nudgeTemperature(device, value, 1) <= value} onClick={() => nudge(1)}><Plus size={19} /></button>
  </div>;
}
