import { useEffect, useId, useRef, useState } from "react";
import { ArrowDownUp, ArrowLeftRight, Move, Pause, AirVent, ChevronRight, X, Wind, type LucideIcon } from "lucide-react";
import type { SmartClimate, ClimateCommand, AirflowPosition } from "@/api/smartHome";
import { airflowLabel, airflowSummary, automaticSwing, customDirectionOptions, louverRayIndex, type AutomaticSwing, type AirflowAxis } from "@/lib/airflowControls";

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
// Draw the five rays as in the supplied SmartHome screenshot. Only the
// requested ray is emphasized; the AC outline and other rays remain static.
function LouverGlyph({axis,position}:{axis:AirflowAxis;position:string}){
  const active=louverRayIndex(axis,position);
  const rays=axis==="vertical"?["M18 15l-7-7","M16 20l-9-4","M15 25H5","M16 30l-9 4","M18 35l-7 7"]:["M14 30l-7 7","M20 32l-4 9","M25 33v10","M30 32l4 9","M36 30l7 7"];
  return <svg viewBox="0 0 50 50" className="h-[66%] w-[66%]" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {axis==="vertical"?<rect x="22" y="7" width="13" height="36" rx=".8" strokeWidth="2.3"/>:<rect x="7" y="12" width="36" height="13" rx=".8" strokeWidth="2.3"/>}
    {rays.map((path,i)=><path key={i} d={path} strokeWidth={i===active?2.8:2.1} opacity={i===active?1:.19}/>)}
  </svg>;
}
function SwingPill({axis,automatic,disabled,onCommand}:{axis:AirflowAxis;automatic:AutomaticSwing;disabled:boolean;onCommand:(command:ClimateCommand)=>void}){
  const title=axis==="vertical"?"Up and Down":"Left and Right";
  const Icon=axis==="vertical"?ArrowDownUp:ArrowLeftRight;
  return <button type="button" aria-pressed={automatic.enabled} aria-label={title+" automatic swing"} disabled={disabled||automatic.next===null} onClick={()=>{if(automatic.next!==null)onCommand({action:automatic.action,mode:automatic.next});}} className={"flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-full px-2 py-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40 sm:text-sm "+(automatic.enabled?"bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950":"bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-white/10 dark:text-stone-300")}><Icon size={18} className="shrink-0" aria-hidden="true"/><span>{title}</span></button>;
}
function DirectionRow({setting,axis,automatic,disabled,onChange}:{setting:AirflowPosition;axis:AirflowAxis;automatic:AutomaticSwing|null;disabled:boolean;onChange:(position:string)=>void}){
  const title=axis==="vertical"?"Up and Down":"Left and Right";
  const options=customDirectionOptions(axis,setting.positions);
  const locked=disabled||!setting.available||!!automatic?.enabled;
  const selected=(position:string)=>!automatic?.enabled&&setting.position===position;
  return <div role="group" aria-label={title+" custom direction"} className="space-y-2">
    <div className="grid grid-cols-5 items-center justify-items-center gap-2">
      {options.known.map(position=><button type="button" key={position} title={title+": "+airflowLabel(position)} aria-label={title+": "+airflowLabel(position)} aria-pressed={selected(position)} disabled={locked} onClick={()=>{if(position!==setting.position)onChange(position);}} className={"flex aspect-square w-full max-w-[58px] items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40 "+(selected(position)?"bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950":"bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-white/10 dark:text-stone-300")}><LouverGlyph axis={axis} position={position}/></button>)}
    </div>
    {!!options.extra.length&&<div className="flex flex-wrap gap-2">{options.extra.map(position=><button type="button" key={position} aria-label={title+": "+airflowLabel(position)} aria-pressed={selected(position)} disabled={locked} onClick={()=>{if(position!==setting.position)onChange(position);}} className={buttonClass+" px-3 text-xs "+(selected(position)?selectedClass:idleClass)}>{airflowLabel(position)}</button>)}</div>}
    <div className="flex min-h-5 items-center justify-between gap-2 px-1 text-[11px] text-stone-500 dark:text-stone-400">
      <span>{title}{!setting.available?" · Unavailable":automatic?.enabled?" · Automatic":setting.position&&setting.position!=="off"?" · "+airflowLabel(setting.position):""}</span>
      {options.canClear&&<button type="button" aria-label={title+": Off"} aria-pressed={selected("off")} disabled={locked} onClick={()=>{if(setting.position!=="off")onChange("off");}} className={"min-h-8 rounded-full px-3 focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40 "+(selected("off")?"bg-emerald-100 font-semibold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200":"underline")}>Off</button>}
    </div>
  </div>;
}

export default function SwingControls({device,disabled,onCommand,busy=false,error=""}:{device:SmartClimate;disabled:boolean;onCommand:(command:ClimateCommand)=>void;busy?:boolean;error?:string}){
  const modes=[...new Set(device.swingModes??[])], horizontal=[...new Set(device.swingHorizontalModes??[])];
  const verticalAuto=automaticSwing("vertical",modes,device.swingMode,horizontal,device.swingHorizontalMode);
  const horizontalAuto=automaticSwing("horizontal",modes,device.swingMode,horizontal,device.swingHorizontalMode);
  const fallbackCombined=horizontal.length===0&&modes.length>0&&(!verticalAuto&&!horizontalAuto||modes.some(m=>!["off","vertical","horizontal","both"].includes(m)));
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
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Airflow</span><span className="mt-0.5 block truncate text-xs text-stone-500 dark:text-stone-400">{summary}</span></span><ChevronRight size={18} className="shrink-0 text-stone-500 dark:text-stone-400" aria-hidden="true"/>
    </button>}
    <dialog ref={dialog} aria-labelledby={titleId} onClose={()=>{setOpen(false);trigger.current?.focus();}} onClick={e=>{if(e.target===e.currentTarget)close();}} className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none overflow-hidden rounded-t-[2rem] border-0 bg-white p-0 text-stone-900 shadow-2xl backdrop:bg-black/50 dark:bg-stone-900 dark:text-stone-100 sm:inset-0 sm:m-auto sm:w-[calc(100%_-_2rem)] sm:max-w-md sm:rounded-3xl">
      <div className="flex max-h-[85dvh] flex-col">
        <header className="relative flex shrink-0 items-center justify-center px-5 pb-2 pt-5">
          <h2 id={titleId} className="text-xl font-semibold">Airflow</h2>
          <button type="button" autoFocus aria-label="Close airflow controls" onClick={close} className="absolute right-4 top-3 flex h-10 w-10 items-center justify-center rounded-full text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-white/10"><X size={20}/></button>
        </header>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {(!device.available||device.state==="off")&&<p role="status" className="rounded-xl bg-stone-100 p-3 text-xs text-stone-600 dark:bg-white/5 dark:text-stone-300">{!device.available?"AC is unavailable. Controls will unlock when it reconnects.":"Turn on the AC to adjust airflow."}</p>}
          {busy&&<p role="status" className="text-xs text-stone-500 dark:text-stone-400">Applying setting — waiting for Home Assistant…</p>}
          {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-800 dark:bg-red-900/30 dark:text-red-200">{error}</p>}
          {!hasControls&&<p className="text-sm text-stone-500 dark:text-stone-400">Home Assistant is not currently reporting airflow controls.</p>}
          {(verticalAuto||horizontalAuto||modes.length>0||horizontal.length>0)&&<section className="space-y-3" aria-label="Fan Direction">
            <h3 className="text-base font-medium">Fan Direction</h3>
            {(verticalAuto||horizontalAuto)&&<div className="grid grid-cols-2 gap-3">
              {verticalAuto&&<SwingPill axis="vertical" automatic={verticalAuto} disabled={disabled} onCommand={onCommand}/>}
              {horizontalAuto&&<SwingPill axis="horizontal" automatic={horizontalAuto} disabled={disabled} onCommand={onCommand}/>}
            </div>}
            {(fallbackCombined||horizontal.length>0&&!verticalAuto&&modes.length>0)&&<SwingGroup title={horizontal.length?"Vertical swing":"Swing mode"} modes={modes} current={device.swingMode} disabled={disabled} axis={horizontal.length?"vertical":"combined"} onChange={mode=>onCommand({action:"swing_mode",mode})}/>}
            {!!horizontal.length&&!horizontalAuto&&<SwingGroup title="Horizontal swing" modes={horizontal} current={device.swingHorizontalMode} disabled={disabled} axis="horizontal" onChange={mode=>onCommand({action:"swing_horizontal_mode",mode})}/>}
          </section>}
          {(device.verticalAirflow||device.horizontalAirflow)&&<section className="space-y-4" aria-label="Custom Direction">
            <h3 className="text-base font-medium">Custom Direction</h3>
            {device.verticalAirflow&&<DirectionRow setting={device.verticalAirflow} axis="vertical" automatic={verticalAuto} disabled={disabled} onChange={mode=>onCommand({action:"airflow_vertical",mode})}/>}
            {device.horizontalAirflow&&<DirectionRow setting={device.horizontalAirflow} axis="horizontal" automatic={horizontalAuto} disabled={disabled} onChange={mode=>onCommand({action:"airflow_horizontal",mode})}/>}
            {(verticalAuto?.enabled||horizontalAuto?.enabled)&&<p className="text-xs text-stone-500 dark:text-stone-400">Turn off automatic swing for an axis to choose its fixed direction.</p>}
          </section>}
        </div>
      </div>
    </dialog>
  </>;
}
