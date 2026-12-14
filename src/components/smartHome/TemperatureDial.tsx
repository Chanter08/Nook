import { useId, useRef, useState, type PointerEvent } from "react";
import { Minus, Plus, type LucideIcon } from "lucide-react";
import { arcFraction, snapTemperature, temperatureFromArc } from "@/lib/temperatureDial";

const cx=160,cy=143,r=122;
const arc="M 38 143 A 122 122 0 0 1 282 143";
const button="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-emerald-900 shadow-sm ring-1 ring-emerald-900/10 transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40 dark:bg-stone-800 dark:text-emerald-100 dark:ring-white/10 dark:hover:bg-stone-700";
type Props={target:number|null;min:number|null;max:number|null;step:number;unit:string;disabled:boolean;modeLabel:string;ModeIcon:LucideIcon;onChange:(value:number)=>void};

export default function TemperatureDial({target,min,max,step,unit,disabled,modeLabel,ModeIcon,onChange}:Props){
  const gradientId=useId();
  const [draft,setDraft]=useState<number|null>(null);
  const pending=useRef<number|null>(null);
  const pointer=useRef<number|null>(null);
  const rangeValid=min!==null&&max!==null&&Number.isFinite(min)&&Number.isFinite(max)&&max>min;
  const locked=disabled||!rangeValid||target===null;
  const lower=min??0,upper=max??0;
  const value=locked?target:(draft??target);
  const fraction=rangeValid&&value!==null?Math.max(0,Math.min(1,(value-lower)/(upper-lower))):0;
  const angle=Math.PI+fraction*Math.PI;
  const next=(v:number)=>snapTemperature(v,lower,upper,step);
  const send=(v:number)=>{if(!locked&&target!==null&&Math.abs(v-target)>1e-7)onChange(v);};
  const cancel=()=>{pointer.current=null;pending.current=null;setDraft(null);};
  const update=(e:PointerEvent<SVGSVGElement>)=>{
    const matrix=e.currentTarget.getScreenCTM();
    if(!matrix)return;
    const p=e.currentTarget.createSVGPoint();
    p.x=e.clientX;p.y=e.clientY;
    const local=p.matrixTransform(matrix.inverse());
    // Avoid a sudden jump to either endpoint when the finger crosses the centre.
    if(Math.hypot(local.x-cx,local.y-cy)<45)return;
    const v=temperatureFromArc(arcFraction(local.x,local.y,cx,cy),lower,upper,step);
    pending.current=v;setDraft(v);
  };
  return <section className="mt-4 rounded-[1.65rem] bg-gradient-to-br from-emerald-50 via-[#f2f6ec] to-stone-50 px-3 pb-5 pt-4 dark:from-emerald-950/60 dark:via-[#26382e] dark:to-stone-900 sm:px-5" aria-label="Target temperature">
    <div className="mx-auto max-w-[360px]">
      <div className="relative">
      <svg viewBox="0 0 320 157" className={"block w-full overflow-visible rounded-2xl focus-visible:outline-2 focus-visible:outline-emerald-600 "+(locked?"":"cursor-pointer")} role="slider" tabIndex={locked?-1:0} aria-label="Target temperature" aria-disabled={locked} aria-valuemin={rangeValid?lower:undefined} aria-valuemax={rangeValid?upper:undefined} aria-valuenow={rangeValid&&value!==null?Math.max(lower,Math.min(upper,value)):undefined} aria-valuetext={value===null?"Unavailable":value+unit}
        onPointerDown={e=>{if(locked||!e.isPrimary||e.button!==0)return;
          const matrix=e.currentTarget.getScreenCTM();if(!matrix)return;
          const p=e.currentTarget.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const local=p.matrixTransform(matrix.inverse());
          if(Math.abs(Math.hypot(local.x-cx,local.y-cy)-r)>30||local.y>cy+20)return;
          pointer.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);update(e);}}
        onPointerMove={e=>{if(!locked&&pointer.current===e.pointerId)update(e);}}
        onPointerUp={e=>{if(pointer.current!==e.pointerId)return;const v=pending.current;cancel();if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);if(v!==null)send(v);}}
        onPointerCancel={cancel} onLostPointerCapture={cancel}
        onKeyDown={e=>{if(locked||target===null)return;const change:Record<string,number>={ArrowLeft:-step,ArrowDown:-step,ArrowRight:step,ArrowUp:step,PageDown:-step*5,PageUp:step*5};if(e.key==="Home"||e.key==="End"||e.key in change){e.preventDefault();if(!e.repeat)send(next(e.key==="Home"?lower:e.key==="End"?upper:target+change[e.key]));}}}
        style={{touchAction:locked?"auto":"none"}}>
        <defs>
          <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="38" y1="143" x2="282" y2="143">
            <stop offset="0%" className="[stop-color:#5ee9b5] dark:[stop-color:#a4f4cf]"/>
            <stop offset="52%" className="[stop-color:#009966] dark:[stop-color:#5ee9b5]"/>
            <stop offset="100%" className="[stop-color:#006045] dark:[stop-color:#009966]"/>
          </linearGradient>
        </defs>
        <path d={arc} fill="none" strokeWidth="14" strokeLinecap="round" className="stroke-emerald-900/10 dark:stroke-emerald-100/15"/>
        {rangeValid&&value!==null&&<>
          {fraction>0&&<path d={arc} pathLength={100} fill="none" strokeWidth="14" strokeLinecap="round" strokeDasharray={fraction*100+" 100"} stroke={locked?undefined:"url(#"+gradientId+")"} className={locked?"stroke-stone-400 dark:stroke-stone-500":undefined}/>}
          <circle cx={cx+r*Math.cos(angle)} cy={cy+r*Math.sin(angle)} r="9" strokeWidth="3" className={locked?"fill-stone-300 stroke-white dark:stroke-stone-700":"fill-[#006045] stroke-white dark:fill-emerald-300 dark:stroke-emerald-950"}/>
        </>}
      </svg>
        <div className="pointer-events-none absolute inset-x-[20%] top-[36%] flex flex-col items-center gap-1 text-center">
          <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-emerald-900 dark:bg-stone-800/80 dark:text-emerald-100"><ModeIcon size={13}/>{modeLabel}</span>
          <div className="whitespace-nowrap text-[clamp(1.5rem,5vw,2.4rem)] font-semibold leading-tight tracking-tight tabular-nums text-emerald-950 dark:text-emerald-100">{value===null?"—":value}<span className="text-[0.56em]">{value===null?"":unit}</span></div>
          <div className="text-[10px] text-stone-500 dark:text-stone-400">Target temperature</div>
        </div>
      </div>
      {rangeValid&&<div className="mx-[8%] mt-2 flex justify-between text-xs font-medium tabular-nums text-stone-500 dark:text-stone-400"><span>{lower}{unit}</span><span>{upper}{unit}</span></div>}
      <div className="mt-5 flex items-center justify-center gap-10 sm:mt-6 sm:gap-12">
        <button type="button" className={button} aria-label="Lower target temperature" disabled={locked||target===null||next(target-step)>=target} onClick={()=>target!==null&&send(next(target-step))}><Minus size={20}/></button>
        <button type="button" className={button} aria-label="Raise target temperature" disabled={locked||target===null||next(target+step)<=target} onClick={()=>target!==null&&send(next(target+step))}><Plus size={20}/></button>
      </div>
    </div>
    {!rangeValid&&<p className="mt-2 text-center text-xs text-stone-500 dark:text-stone-400">Temperature range unavailable</p>}
  </section>;
}
