import type { MouseEvent } from "react";
import { bodyHeight, bodyLines, bodyOutline, bodyWidth, headOutline, markFor, spotAt, spotIn, type Mark } from "@/lib/bodyMap";
import type { Pain } from "@/types/fitness";

/** The body to tap. The list beside it offers the same areas to people who can't use the drawing. */
export default function BodyMap({ back, pains, picked, onPick }: { back: boolean; pains: { id: string; pain: Pain }[]; picked: Mark | null; onPick: (mark: Mark) => void }) {
  const view = back ? "back" : "front", chosen = picked && spotIn(view, picked.id);
  function tap(event: MouseEvent<SVGSVGElement>) {
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const spot = spotAt(view, x, y);
    if (spot) onPick({ id: spot.id, x: Math.round(Math.max(0, Math.min(bodyWidth, x))), y: Math.round(Math.max(0, Math.min(bodyHeight, y))), back });
  }
  const pins = pains.map(({ id, pain }) => ({ ...markFor(id, pain), score: pain.v })).filter(pin => pin.back === back && pin.id !== picked?.id);
  return <div className="relative mx-auto w-full max-w-xs">
    <p aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-2 flex justify-between text-[13px] font-medium text-stone-500 dark:text-stone-400"><span>{back ? "Left" : "Right"}</span><span>{back ? "Right" : "Left"}</span></p>
    <svg viewBox={`0 0 ${bodyWidth} ${bodyHeight}`} onClick={tap} aria-hidden="true" className="mx-auto block h-[min(56dvh,30rem)] min-h-80 w-full cursor-pointer touch-manipulation select-none">
      <defs><clipPath id="nook-body"><path d={bodyOutline} /><path d={headOutline} /></clipPath></defs>
      <g className="fill-stone-200 dark:fill-stone-700"><path d={bodyOutline} /><path d={headOutline} /></g>
      {chosen && <line x1={chosen.from[0]} y1={chosen.from[1]} x2={chosen.to[0] + .01} y2={chosen.to[1]} strokeWidth={chosen.r * 2} strokeLinecap="round" clipPath="url(#nook-body)" className="stroke-emerald-900/30 dark:stroke-emerald-400/40" />}
      <path d={bodyLines[view]} fill="none" strokeWidth="1.2" strokeLinecap="round" className="stroke-stone-400 dark:stroke-stone-500" />
      {pins.map(pin => <g key={pin.id}><circle cx={pin.x} cy={pin.y} r="9" strokeWidth="2" className={"stroke-white dark:stroke-stone-900 " + (pin.score >= 7 ? "fill-red-700" : "fill-orange-700")} />
        <text x={pin.x} y={pin.y + 3.6} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">{pin.score}</text></g>)}
      {picked && picked.back === back && <circle cx={picked.x} cy={picked.y} r="7" strokeWidth="2.5" className="fill-emerald-900 stroke-white dark:stroke-stone-900" />}
    </svg>
  </div>;
}
