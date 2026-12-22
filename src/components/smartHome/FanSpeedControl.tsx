import { useEffect, useRef, useState } from "react";
import { gradientRangeStyle } from "@/lib/gradientRange";
import { Fan, VolumeX, RefreshCw } from "lucide-react";
import { fanControls, fanModeLabel, nearestFanStop } from "@/lib/fanControls";

export default function FanSpeedControl({modes,mode,disabled,onChange}:{modes:string[];mode:string|null;disabled:boolean;onChange:(mode:string)=>void}){
  const {auto,silent,stops,other}=fanControls(modes);
  const selected=stops.find(s=>s.mode===mode);
  // Keep the native thumb position continuous while dragging. Only the displayed
  // requested speed and the final command snap to an advertised preset.
  const [draft,setDraft]=useState<number|null>(null);
  const pending=useRef<number|null>(null);
  const pointer=useRef(false);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const lastManual=useRef<number|null>(null);
  const selectedPercent=selected?.percent;
  useEffect(()=>{if(selectedPercent!==undefined)lastManual.current=selectedPercent;},[selectedPercent]);
  const min=stops[0]?.percent??0,max=stops[stops.length-1]?.percent??100;
  const display=draft??selected?.percent??Math.max(min,Math.min(max,lastManual.current??(min+max)/2));
  const preview=draft!==null?nearestFanStop(stops,draft):selected;
  const clear=()=>{if(timer.current!==null)clearTimeout(timer.current);timer.current=null;pending.current=null;pointer.current=false;setDraft(null);};
  useEffect(()=>()=>{if(timer.current!==null)clearTimeout(timer.current);},[]);
  useEffect(()=>{if(disabled){if(timer.current!==null)clearTimeout(timer.current);timer.current=null;pending.current=null;pointer.current=false;setDraft(null);}},[disabled]);
  const commit=()=>{
    if(timer.current!==null)clearTimeout(timer.current);timer.current=null;
    const value=pending.current;pending.current=null;pointer.current=false;setDraft(null);
    if(value===null||disabled)return;
    const stop=nearestFanStop(stops,value);
    if(stop&&stop.mode!==mode)onChange(stop.mode);
  };
  const button=(value:string,label:string,Icon?:typeof Fan)=><button type="button" key={value} disabled={disabled} aria-pressed={draft===null&&mode===value}
    onClick={()=>{clear();if(mode!==value)onChange(value);}}
    className={"flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium disabled:opacity-40 "+(draft===null&&mode===value?"border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-100":"border-stone-200 dark:border-white/15")}>
    {Icon&&<Icon size={17}/>}<span>{label}</span></button>;
  return <section className="mt-5 border-t border-stone-100 pt-4 dark:border-white/10" aria-label="Fan speed controls">
    <div className="flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-sm font-medium"><Fan size={17}/>Fan speed</span><span className="text-sm font-semibold tabular-nums text-emerald-800 dark:text-emerald-200">{preview?preview.percent+"%":mode?fanModeLabel(mode):"—"}</span></div>
    {stops.length>1&&<div className="mt-4">
      <input type="range" min={min} max={max} step={1} value={display} disabled={disabled} aria-label="Manual fan speed" aria-valuetext={preview?preview.percent+" percent":"Manual speed not selected"}
        onPointerDown={()=>{pointer.current=true;if(timer.current!==null)clearTimeout(timer.current);timer.current=null;}}
        onPointerUp={e=>{pending.current=Number(e.currentTarget.value);commit();}}
        onPointerCancel={clear}
        onBlur={commit}
        onKeyDown={e=>{if(!["ArrowLeft","ArrowDown","ArrowRight","ArrowUp","Home","End","PageUp","PageDown"].includes(e.key))return;e.preventDefault();const closest=nearestFanStop(stops,display);const i=stops.findIndex(s=>s.mode===closest?.mode);const index=e.key==="Home"?0:e.key==="End"?stops.length-1:Math.max(0,Math.min(stops.length-1,i+(["ArrowLeft","ArrowDown","PageDown"].includes(e.key)?-1:1)));const next=stops[index];pending.current=next.percent;setDraft(next.percent);if(timer.current!==null)clearTimeout(timer.current);timer.current=setTimeout(commit,400);}}
        onChange={e=>{const value=Number(e.currentTarget.value);pending.current=value;setDraft(value);if(!pointer.current){if(timer.current!==null)clearTimeout(timer.current);timer.current=setTimeout(commit,400);}}}
        style={gradientRangeStyle(selected||draft!==null?display:min,min,max)}
        className={"nook-range block h-11 w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 "+(!selected&&draft===null?"opacity-50":"")}/>
      <div className="relative mx-2 h-6 text-[10px] text-stone-500 dark:text-stone-400" aria-hidden="true">
        {stops.map((s,i)=><span key={s.mode} className={"absolute "+(i===0?"":i===stops.length-1?"-translate-x-full":"-translate-x-1/2")} style={{left:(s.percent-min)/(max-min)*100+"%"}}>{s.percent}%</span>)}
      </div>
      <p className="text-xs text-stone-500 dark:text-stone-400">{!selected&&draft===null?"Choose a manual speed to leave the current mode.":"Select a supported manual speed."}</p>
    </div>}
    <div className="mt-5 flex flex-wrap gap-3">{silent&&button(silent,"Silent",VolumeX)}{auto&&button(auto,"Auto",RefreshCw)}{stops.length===1&&button(stops[0].mode,stops[0].percent+"%")}{other.map(m=>button(m,fanModeLabel(m)))}</div>
  </section>;
}
