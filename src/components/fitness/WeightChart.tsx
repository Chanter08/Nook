import { useEffect, useRef, useState, type PointerEvent } from "react";
import { addDays, average, dayOf, daysBetween, oneDecimal, planLine, showDay, weighDays } from "@/lib/fitness";
import type { FitnessLog } from "@/types/fitness";

const height = 280, left = 36, right = 10, top = 12, bottom = 28;
/** Daily weigh-ins, their 7-day average and the planned line. The numbers are also listed in a table below it. */
export default function WeightChart({ log, range }: { log: FitnessLog; range: "12" | "all" }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0), [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const { startDate, start } = log.profile, plan = planLine(log.profile), weighed = weighDays(log), planEnd = addDays(startDate, (plan.length - 1) * 7);
  const first = weighed[0] && weighed[0] < startDate ? weighed[0] : startDate, recent = addDays(log.today, -56);
  const from = range === "12" && recent > first ? recent : first;
  let to = range === "12" ? addDays(from, 84) : planEnd;
  if (to < log.today) to = log.today;
  const span = Math.max(1, daysBetween(to, from));
  const planAt = (key: string) => {
    const week = daysBetween(key, startDate) / 7, index = Math.min(plan.length - 1, Math.floor(week));
    return week < 0 ? start : plan[index] + (plan[Math.min(plan.length - 1, index + 1)] - plan[index]) * Math.min(1, week - index);
  };
  const shown = weighed.filter(key => key >= from), values = [...shown.map(key => log.days[key].w!), planAt(from), planAt(to)];
  let low = Math.floor(Math.min(...values) - 1), high = Math.ceil(Math.max(...values) + 1);
  const step = high - low > 14 ? 5 : 2;
  low = Math.floor(low / step) * step; high = Math.ceil(high / step) * step;
  const x = (key: string) => left + (width - left - right) * daysBetween(key, from) / span, y = (kg: number) => top + (height - top - bottom) * (high - kg) / (high - low);
  const path = (points: [string, number][]) => points.map(([key, kg], i) => (i ? "L" : "M") + x(key).toFixed(1) + " " + y(kg).toFixed(1)).join("");
  const planKeys = [...Array.from({ length: Math.ceil(span / 7) }, (_, i) => addDays(from, i * 7)), to], ticks = width < 500 ? 4 : 7;
  const move = (event: PointerEvent) => {
    const inside = (event.clientX - box.current!.getBoundingClientRect().left - left) / (width - left - right);
    setAt(Math.max(0, Math.min(span, Math.round(inside * span))));
  };
  const key = at === null ? null : addDays(from, at), weight = key ? dayOf(log, key).w : undefined, latest = weighed.at(-1);

  return <div ref={box} className="relative mt-3 touch-pan-y" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)}>
    <svg width="100%" height={height} role="img" className="block text-xs" aria-label={latest ? `Weight against the plan. 7-day average ${oneDecimal(average(log, latest)!.value)} kg, goal ${log.profile.goal} kg. Every weigh-in is listed below.` : "Weight against the plan. No weigh-ins yet."}>
      {width > 0 && <>
        {Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step).map(kg => <g key={kg}><line x1={left} x2={width - right} y1={y(kg)} y2={y(kg)} className="stroke-line" /><text x={left - 8} y={y(kg) + 4} textAnchor="end" className="fill-stone-500 tabular-nums dark:fill-stone-400">{kg}</text></g>)}
        {Array.from({ length: ticks }, (_, i) => addDays(from, Math.round(span * i / (ticks - 1)))).map((tick, i) => <text key={tick + i} x={x(tick)} y={height - 6} textAnchor={i === 0 ? "start" : i === ticks - 1 ? "end" : "middle"} className="fill-stone-500 dark:fill-stone-400">{showDay(tick, span > 200 ? { month: "short", year: "2-digit" } : { day: "numeric", month: "short" })}</text>)}
        <path d={path(planKeys.map(k => [k, planAt(k)]))} fill="none" strokeWidth="1.5" strokeDasharray="6 4" className="stroke-stone-500 dark:stroke-stone-400" />
        {shown.map(k => <circle key={k} cx={x(k)} cy={y(log.days[k].w!)} r="3.5" className="fill-amber-600/50 dark:fill-amber-400/50" />)}
        {shown.length > 1 && <path d={path(shown.map(k => [k, average(log, k)!.value]))} fill="none" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" className="stroke-emerald-900 dark:stroke-emerald-400" />}
        {!shown.length && <text x={left + 12} y={height - bottom - 14} className="fill-stone-500 text-sm dark:fill-stone-400">Your first weigh-in starts the solid line.</text>}
        {key && <line x1={x(key)} x2={x(key)} y1={top} y2={height - bottom} className="stroke-stone-400" />}
      </>}
    </svg>
    {key && <p className="pointer-events-none absolute top-0 whitespace-nowrap rounded-lg bg-stone-900 px-2.5 py-1 text-[13px] text-white dark:bg-stone-100 dark:text-stone-900" style={x(key) > width / 2 ? { right: width - x(key) + 8 } : { left: x(key) + 8 }}>
      {showDay(key, { day: "numeric", month: "short" })}: {weight ? weight + " kg, " : ""}plan {oneDecimal(planAt(key))} kg</p>}
  </div>;
}
