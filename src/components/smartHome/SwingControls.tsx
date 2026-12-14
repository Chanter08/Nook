import { useEffect, useId, useRef, useState } from "react";
import { ArrowDownUp, ArrowLeftRight, Move, Pause, AirVent, ArrowRight, Ban, ChevronRight, X, Wind, type LucideIcon } from "lucide-react";
import type { SmartClimate, ClimateCommand, AirflowPosition } from "@/api/smartHome";
import { airflowGlyph, airflowLabel, airflowSummary, type AirflowAxis } from "@/lib/airflowControls";

const buttonClass="flex min-h-12 min-w-0 items-center justify-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40 ";
const selectedClass="border-emerald-700 bg-emerald-700 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-emerald-950";
const idleClass="border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 dark:border-white/10 dark:bg-white/5 dark:text-stone-300 dark:hover:bg-white/10";
function SwingGroup({title,modes,current,disabled,axis,onChange}:{title:string;modes:string[];current?:string|null;disabled:boolean;axis:"combined"|"vertical"|"horizontal";onChange:(mode:string)=>void}){
  const icon=(mode:string):LucideIcon=>mode==="off"?Pause:mode==="both"?Move:mode==="horizontal"||axis==="horizontal"?ArrowLeftRight:mode==="vertical"||axis==="vertical"?ArrowDownUp:AirVent;
  return <section className="space-y-2" role="group" aria-label={title}>
    <div className="flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">{title}</h4><span className="text-xs font-medium text-stone-500 dark:text-stone-400">{current==null?"Unknown":airflowLabel(current)}</span></div>
    <div className="grid grid-cols-4 gap-2">
      {modes.map(mode=>{const Icon=icon(mode);return <button key={mode} type="button" title={airflowLabel(mode)} aria-label={title+": "+airflowLabel(mode)} aria-pressed={mode===current} disabled={disabled} onClick={()=>{if(mode!==current)onChange(mode);}} className={buttonClass+" flex-col gap-1 px-1 py-2 "+(mode===current?selectedClass:idleClass)}><Icon size={22} aria-hidden="true"/><span className="break-words text-center text-[10px] font-medium">{airflowLabel(mode)}</span></button>;})}
    </div>
  </section>;
}
function FixedDirection({setting,axis,disabled,onChange}:{setting:AirflowPosition;axis:AirflowAxis;disabled:boolean;onChange:(position:string)=>void}){
  const title=axis==="vertical"?"Fixed vertical angle":"Fixed horizontal angle";
  const Icon=axis==="vertical"?ArrowDownUp:ArrowLeftRight;
  return <section className="space-y-2" role="group" aria-label={title}>
    <div className="flex items-center justify-between gap-2"><h4 className="flex items-center gap-1.5 text-sm font-semibold"><Icon size={17} aria-hidden="true"/>{title}</h4><span className="text-right text-xs font-medium text-stone-500 dark:text-stone-400">{setting.available?(setting.position?airflowLabel(setting.position):"Unknown"):"Unavailable"}</span></div>
    <div className="grid grid-cols-6 gap-1.5">
      {setting.positions.map(position=>{
        const glyph=airflowGlyph(axis,position);
        const label=airflowLabel(position);
        return <button type="button" key={position} title={label} aria-label={title+": "+label} aria-pressed={setting.position===position} disabled={disabled||!setting.available} onClick={()=>{if(position!==setting.position)onChange(position);}} className={buttonClass+" aspect-square px-0.5 "+(setting.position===position?selectedClass:idleClass)}>
          {glyph.kind==="off"?<Ban size={21} aria-hidden="true"/>:glyph.kind==="arrow"?<ArrowRight size={24} aria-hidden="true" style={{transform:"rotate("+glyph.rotation+"deg)"}}/>:<span className="break-all text-center text-[10px] leading-tight">{label}</span>}
        </button>;
      })}
    </div>
    <p className="text-[11px] text-stone-500 dark:text-stone-400">{axis==="vertical"?"Side view · right points straight ahead":"Top view · up points straight ahead"}</p>
  </section>;
}

export default function SwingControls({device,disabled,onCommand,busy=false,error=""}:{device:SmartClimate;disabled:boolean;onCommand:(command:ClimateCommand)=>void;busy?:boolean;error?:string}){
  const modes=[...new Set(device.swingModes??[])], horizontal=[...new Set(device.swingHorizontalModes??[])];
  const hasControls=!!(modes.length||horizontal.length||device.verticalAirflow||device.horizontalAirflow);
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const titleId=useId();
  const [open,setOpen]=useState(false);
  useEffect(()=>{
    if(!open)return;
    const previous=document.body.style.overflow;
    document.body.style.overflow="hidden";
    return()=>{document.body.style.overflow=previous;};
  },[open]);
  function show(){
    const node=dialog.current;
    if(node&&!node.open){node.showModal();setOpen(true);}
  }
  function close(){dialog.current?.close();}
  const summary=!device.available?"Unavailable":device.state==="off"?"AC is off":airflowSummary(device.swingMode,device.swingHorizontalMode,device.verticalAirflow?.available?device.verticalAirflow.position:null,device.horizontalAirflow?.available?device.horizontalAirflow.position:null);
  return <>
    {hasControls&&<button ref={trigger} type="button" aria-haspopup="dialog" aria-expanded={open} aria-label="Open airflow controls" onClick={show} className="mt-5 flex min-h-16 w-full items-center gap-3 rounded-2xl border border-stone-200 px-3 py-3 text-left transition hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-emerald-600 dark:border-white/10 dark:hover:bg-white/5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200"><Wind size={22} aria-hidden="true"/></span>
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Airflow</span><span className="mt-0.5 block truncate text-xs text-stone-500 dark:text-stone-400">{summary}</span></span><ChevronRight size={18} className="shrink-0 text-stone-400" aria-hidden="true"/>
    </button>}
    <dialog ref={dialog} aria-labelledby={titleId} onClose={()=>{setOpen(false);trigger.current?.focus();}} onClick={e=>{if(e.target===e.currentTarget)close();}} className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none overflow-hidden rounded-t-[2rem] border-0 bg-white p-0 text-stone-900 shadow-2xl backdrop:bg-black/50 dark:bg-stone-900 dark:text-stone-100 sm:inset-0 sm:m-auto sm:w-[calc(100%-2rem)] sm:max-w-md sm:rounded-3xl">
      <div className="flex max-h-[85dvh] flex-col">
        <header className="flex shrink-0 items-center gap-3 border-b border-stone-100 px-5 py-4 dark:border-white/10">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200"><Wind size={23} aria-hidden="true"/></span>
          <div className="min-w-0 flex-1"><h2 id={titleId} className="text-lg font-semibold">Airflow</h2><p className="truncate text-xs text-stone-500 dark:text-stone-400">{device.name}</p></div>
          <button type="button" autoFocus aria-label="Close airflow controls" onClick={close} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-600 dark:bg-white/10 dark:text-stone-300"><X size={19}/></button>
        </header>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          {(!device.available||device.state==="off")&&<p role="status" className="rounded-xl bg-stone-100 p-3 text-xs text-stone-600 dark:bg-white/5 dark:text-stone-300">{!device.available?"AC is unavailable. Controls will unlock when it reconnects.":"Turn on the AC to adjust airflow."}</p>}
          {busy&&<p role="status" className="text-xs text-stone-500">Applying setting — waiting for Home Assistant…</p>}
          {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-800 dark:bg-red-900/30 dark:text-red-200">{error}</p>}
          {!hasControls&&<p className="text-sm text-stone-500">Home Assistant is not currently reporting airflow controls.</p>}
          {!!modes.length&&<SwingGroup title={horizontal.length?"Vertical swing":"Swing mode"} modes={modes} current={device.swingMode} disabled={disabled} axis={horizontal.length?"vertical":"combined"} onChange={mode=>onCommand({action:"swing_mode",mode})}/>}
          {!!horizontal.length&&<SwingGroup title="Horizontal swing" modes={horizontal} current={device.swingHorizontalMode} disabled={disabled} axis="horizontal" onChange={mode=>onCommand({action:"swing_horizontal_mode",mode})}/>}
          {(device.verticalAirflow||device.horizontalAirflow)&&<div className="space-y-4 rounded-2xl border border-stone-100 p-3 dark:border-white/10">
            {device.verticalAirflow&&<FixedDirection setting={device.verticalAirflow} axis="vertical" disabled={disabled} onChange={mode=>onCommand({action:"airflow_vertical",mode})}/>}
            {device.horizontalAirflow&&<FixedDirection setting={device.horizontalAirflow} axis="horizontal" disabled={disabled} onChange={mode=>onCommand({action:"airflow_horizontal",mode})}/>}
            <p className="text-xs leading-relaxed text-stone-500 dark:text-stone-400">For a fixed direction, turn off swing for that axis if needed.</p>
          </div>}
        </div>
        <footer className="shrink-0 border-t border-stone-100 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] dark:border-white/10"><button type="button" onClick={close} className="min-h-11 w-full rounded-xl bg-emerald-900 px-4 text-sm font-semibold text-white dark:bg-emerald-700">Done</button></footer>
      </div>
    </dialog>
  </>;
}
