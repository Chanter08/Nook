import { useEffect, useRef, useState } from "react";
import { Monitor, Power, Cable, Pencil } from "lucide-react";
import { sendSyncBoxCommand, saveHdmiInputs, type HdmiInputPreference, type SmartSyncBox, type SyncBoxCommand } from "@/api/smartHome";

import { inputDisplay } from "@/lib/hdmiInputs";
import HdmiInputEditor from "./HdmiInputEditor";

export default function SyncBoxCard({box,disconnected,refresh}:{box:SmartSyncBox;disconnected:boolean;refresh:()=>Promise<void>}){
  const [editing,setEditing]=useState(false);
  const [saved,setSaved]=useState<HdmiInputPreference[]|null>(null);
  const preferences=saved??box.inputPreferences??[];
  useEffect(()=>{setSaved(null);},[box.inputPreferences]);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [failed,setFailed]=useState(false);
  const active=useRef(false);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const locked=disconnected||!box.approved||busy;
  async function send(command:SyncBoxCommand){
    if(active.current||disconnected||!box.approved)return;
    active.current=true;setBusy(true);setFailed(false);setMessage("");
    try{
      await sendSyncBoxCommand(box.entityId,command);
      if(mounted.current)setMessage("Command sent. Waiting for the reported device state.");
      await refresh();
    }catch(error){if(mounted.current){setFailed(true);setMessage(error instanceof Error?error.message:"Sync Box command failed.");}}
    finally{active.current=false;if(mounted.current)setBusy(false);}
  }
  return <article className="nook-panel min-w-0 self-start rounded-3xl p-4 sm:p-5">
    <header className="flex items-center gap-3">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200"><Monitor size={25}/></span>
      <div className="min-w-0 flex-1"><h2 className="break-words font-semibold">{box.name}</h2><p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">{box.powerState==="on"?"On":box.powerState==="off"?"Off":"Power unknown"}{box.source?" · "+inputDisplay(box.source,preferences).label:""}</p></div>
      <button type="button" aria-label={box.powerState==="on"?"Turn Sync Box off":"Turn Sync Box on"} disabled={locked||!box.powerAvailable} onClick={()=>void send({action:box.powerState==="on"?"turn_off":"turn_on"})} className={"flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-stone-200 transition focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40 dark:border-white/15 "+(box.powerState==="on"?"bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200":"text-stone-500 dark:text-stone-400")}><Power size={22}/></button>
    </header>
    {!box.approved?<div className="mt-4 rounded-xl bg-stone-100 p-3 text-xs dark:bg-white/5">Configure this HDMI entity in HA_SYNC_BOXES to control it.<code className="mt-2 block break-all">{box.entityId}</code></div>:<>
      <section className="mt-5" aria-label="HDMI input">
        <div className="mb-3 flex items-center justify-between gap-2"><h3 className="flex items-center gap-2 text-sm font-semibold"><Cable size={17}/>HDMI source</h3><button type="button" disabled={locked||box.inputPreferencesUnavailable||!box.sources.length} onClick={()=>setEditing(v=>!v)} className="flex items-center gap-1 rounded-lg px-2 py-2 text-xs font-medium text-emerald-800 disabled:opacity-40 dark:text-emerald-200"><Pencil size={14}/>{editing?"Close editor":"Edit inputs"}</button></div>
        <div className="grid grid-cols-2 gap-3">{box.sources.map(source=>{const {label,Icon}=inputDisplay(source,preferences);return <button type="button" key={source} disabled={locked||!box.sourceAvailable} aria-pressed={box.source===source} onClick={()=>{if(box.source!==source)void send({action:"source",value:source});}} className={"flex min-h-20 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40 "+(box.source===source?"border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-100":"border-stone-200 dark:border-white/15")}><Icon size={22}/><span className="max-w-full break-words text-center">{label}</span>{label!==source&&<span className="text-[10px] font-normal opacity-70">{source}</span>}</button>;})}</div>
        {box.inputPreferencesUnavailable&&<p className="mt-2 text-xs text-stone-500 dark:text-stone-400">Saved HDMI names could not be loaded.</p>}
        {editing&&<HdmiInputEditor sources={box.sources} preferences={preferences} onCancel={()=>setEditing(false)} onSave={async input=>{const result=await saveHdmiInputs(box.entityId,input);setSaved(result);setEditing(false);await refresh();}}/>}
        {!box.sourceAvailable&&<p className="mt-2 text-xs text-stone-500 dark:text-stone-400">HDMI source is unavailable in Home Assistant.</p>}
      </section>
      {!box.powerEntityId&&<p className="mt-3 text-xs text-stone-500 dark:text-stone-400">Power control requires the Sync Box's main light or power switch entity in HA_SYNC_BOXES.</p>}
      {box.powerEntityId&&!box.powerAvailable&&<p className="mt-3 text-xs text-stone-500 dark:text-stone-400">The configured power entity is unavailable.</p>}
      {message&&<p role={failed?"alert":"status"} className={"mt-3 text-xs "+(failed?"text-red-700 dark:text-red-300":"text-stone-500 dark:text-stone-400")}>{message}</p>}
      {busy&&<p role="status" className="mt-2 text-xs text-stone-500 dark:text-stone-400">Sending…</p>}
    </>}
  </article>;
}
