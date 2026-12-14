import { useEffect, useRef, useState } from "react";
import { Fan, VolumeX, RefreshCw } from "lucide-react";
import { fanControls, fanModeLabel, nearestFanStop } from "@/lib/fanControls";

export default function FanSpeedControl({modes,mode,disabled,onChange}:{modes:string[];mode:string|null;disabled:boolean;onChange:(mode:string)=>void}){
  const {auto,silent,stops,other}=fanControls(modes);
  const selected=stops.find(s=>s.mode===mode);
  const [draft,setDraft]=useState<number|null>(null);
  const pending=useRef<number|null>(null);
  const pointer=useRef(false);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const current=selected?.percent??stops[0]?.percent??0;
  const display=draft??current;
  const clear=()=>{if(timer.current!==null){clearTimeout(timer.current);timer.current=null;}pending.current=null;setDraft(null);};
  useEffect(()=>()=>{if(timer.current!==null)clearTimeout(timer.current);},[]);
  useEffect(()=>{if(disabled){if(timer.current!==null)clearTimeout(timer.current);timer.current=null;pending.current=null;pointer.current=false;setDraft(null);}},[disabled]);
  const commit=()=>{
    if(timer.current!==null){clearTimeout(timer.current);timer.current=null;}
    const value=pending.current;pending.current=null;setDraft(null);
    if(value===null||disabled)return;
    const stop=nearestFanStop(stops,value);
    if(stop&&stop.mode!==mode)onChange(stop.mode);
  };
  const button=(value:string,label:string,Icon?:typeof Fan)=><button type="button" key={value} disabled={disabled} aria-pressed={mode===value}
    onClick={()=>{clear();if(mode!==value)onChange(value);}}
    className={"flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-medium disabled:opacity-40 "+(mode===value?"border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-100":"border-stone-200 dark:border-white/15")}>
    {Icon&&<Icon size={17}/>}<span>{label}</span></button>;
  return <section className="mt-5 border-t border-stone-100 pt-4 dark:border-white/10" aria-label="Fan speed controls">
    <div className="flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-sm font-medium"><Fan size={17}/>Fan speed</span><span className="text-sm font-semibold tabular-nums text-emerald-800 dark:text-emerald-200">{draft!==null?draft+"%":selected?selected.percent+"%":mode?fanModeLabel(mode):"—"}</span></div>
    {stops.length>1&&<div className="mt-4">
      <input type="range" min={0} max={100} step={1} value={display} disabled={disabled} aria-label="Manual fan speed" aria-valuetext={display+" percent"+(!selected&&draft===null?", manual speed not selected":"")}
        onPointerDown={()=>{pointer.current=true;if(timer.current!==null)clearTimeout(timer.current);}}
        onPointerUp={()=>{pointer.current=false;commit();}}
        onPointerCancel={()=>{pointer.current=false;clear();}}
        onBlur={()=>{pointer.current=false;commit();}}
        onKeyDown={e=>{if(!["ArrowLeft","ArrowDown","ArrowRight","ArrowUp","Home","End","PageUp","PageDown"].includes(e.key))return;e.preventDefault();const i=stops.findIndex(s=>s.percent===display);const index=e.key==="Home"?0:e.key==="End"?stops.length-1:Math.max(0,Math.min(stops.length-1,i+(["ArrowLeft","ArrowDown","PageDown"].includes(e.key)?-1:1)));const next=stops[index];pending.current=next.percent;setDraft(next.percent);if(timer.current!==null)clearTimeout(timer.current);timer.current=setTimeout(commit,350);}}
        onChange={e=>{const value=nearestFanStop(stops,Number(e.target.value))?.percent;if(value===undefined)return;pending.current=value;setDraft(value);if(!pointer.current){if(timer.current!==null)clearTimeout(timer.current);timer.current=setTimeout(commit,350);}}}
        className="block h-8 w-full cursor-pointer accent-emerald-700 disabled:cursor-not-allowed disabled:opacity-40 dark:accent-emerald-400"/>
      <div className="relative h-6 text-[10px] text-stone-500 dark:text-stone-400" aria-hidden="true">
        <span className="absolute left-0">0%</span><span className="absolute right-0">100%</span>
        {stops.filter(s=>s.percent>0&&s.percent<100).map(s=><span key={s.mode} className="absolute -translate-x-1/2" style={{left:s.percent+"%"}}>{s.percent}%</span>)}
      </div>
      <p className="text-xs text-stone-500 dark:text-stone-400">Snaps to supported manual speeds. {stops[0].percent>0?"0% is not a supported setting.":""}</p>
    </div>}
    <div className="mt-3 flex flex-wrap gap-2">{silent&&button(silent,"Silent",VolumeX)}{auto&&button(auto,"Auto",RefreshCw)}{stops.length===1&&button(stops[0].mode,stops[0].percent+"%")}{other.map(m=>button(m,fanModeLabel(m)))}</div>
  </section>;
}
