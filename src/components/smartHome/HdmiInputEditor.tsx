import { useState, type ComponentType } from "react";
import { Cable, Gamepad2, Tv, MonitorPlay, Laptop, Disc3, Speaker, SatelliteDish, Apple, Film, Box, RotateCcw } from "lucide-react";
import type { HdmiInputPreference } from "@/api/smartHome";

type InputIcon = ComponentType<{size?:number;className?:string}>;
function NintendoSwitchIcon({size=24,className}:{size?:number;className?:string}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true" focusable="false">
    <path d="M7 3H10V21H7A5 5 0 0 1 2 16V8A5 5 0 0 1 7 3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
    <circle cx="6.1" cy="8.3" r="1.6" fill="currentColor"/>
    <path fillRule="evenodd" d="M14 2.2H17A5.8 5.8 0 0 1 22.8 8V16A5.8 5.8 0 0 1 17 21.8H14V2.2ZM18.1 12.4A1.9 1.9 0 1 0 18.1 16.2A1.9 1.9 0 0 0 18.1 12.4Z" fill="currentColor"/>
  </svg>;
}
export const inputIcons:Record<string,{label:string;Icon:InputIcon}>={
  cable:{label:"HDMI cable",Icon:Cable},gamepad:{label:"Game console",Icon:Gamepad2},"nintendo-switch":{label:"Nintendo Switch",Icon:NintendoSwitchIcon},tv:{label:"Television",Icon:Tv},
  streaming:{label:"Streaming box",Icon:MonitorPlay},computer:{label:"Computer",Icon:Laptop},
  disc:{label:"Blu-ray / DVD",Icon:Disc3},audio:{label:"Audio system",Icon:Speaker},satellite:{label:"TV receiver",Icon:SatelliteDish},
  apple:{label:"Apple device",Icon:Apple},film:{label:"Media player",Icon:Film},box:{label:"Other device",Icon:Box}
};
export function inputDisplay(source:string,preferences:HdmiInputPreference[]|undefined){
  const preference=preferences?.find(p=>p.source===source);
  return {label:preference?.label?.trim()||source,Icon:(inputIcons[preference?.icon??"cable"]??inputIcons.cable).Icon};
}
export default function HdmiInputEditor({sources,preferences,onSave,onCancel}:{sources:string[];preferences:HdmiInputPreference[];onSave:(input:HdmiInputPreference[])=>Promise<void>;onCancel:()=>void}){
  const [draft,setDraft]=useState<HdmiInputPreference[]>(()=>sources.map(source=>{
    const saved=preferences.find(p=>p.source===source);
    return {source,label:saved?.label??"",icon:saved?.icon??"cable"};
  }));
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const change=(source:string,patch:Partial<HdmiInputPreference>)=>setDraft(old=>old.map(p=>p.source===source?{...p,...patch}:p));
  return <form className="mt-4 space-y-3 rounded-2xl border border-stone-200 p-3 dark:border-white/10" onSubmit={async e=>{
    e.preventDefault();if(saving)return;setSaving(true);setError("");
    try{await onSave(draft);}catch(e){setError(e instanceof Error?e.message:"Could not save input names.");}finally{setSaving(false);}
  }}>
    <p className="text-xs text-stone-500">Rename inputs and choose their icons. Leave the name blank to use the original HDMI source.</p>
    {draft.map(p=>{const Icon=(inputIcons[p.icon]??inputIcons.cable).Icon;return <fieldset key={p.source} disabled={saving} className="space-y-2 rounded-xl bg-stone-50 p-3 dark:bg-white/5">
      <legend className="px-1 text-xs font-semibold">{p.source}</legend>
      <div className="flex items-center gap-2"><Icon size={20} className="shrink-0 text-emerald-700 dark:text-emerald-300"/><input aria-label={p.source+" name"} maxLength={40} value={p.label} placeholder={p.source} onChange={e=>change(p.source,{label:e.target.value})} className="h-11 min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-3 text-sm dark:border-white/10 dark:bg-stone-800"/><button type="button" aria-label={"Reset "+p.source} onClick={()=>change(p.source,{label:"",icon:"cable"})} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-stone-500"><RotateCcw size={17}/></button></div>
      <div className="grid grid-cols-6 gap-1.5" role="group" aria-label={p.source+" icon"}>{Object.entries(inputIcons).map(([id,{label,Icon:Choice}])=><button type="button" key={id} title={label} aria-label={label} aria-pressed={p.icon===id} onClick={()=>change(p.source,{icon:id})} className={"flex min-h-10 items-center justify-center rounded-lg border "+(p.icon===id?"border-emerald-400 bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100":"border-stone-200 text-stone-500 dark:border-white/10")}><Choice size={18}/></button>)}</div>
    </fieldset>;})}
    {error&&<p role="alert" className="text-xs text-red-700 dark:text-red-300">{error}</p>}
    <div className="flex justify-end gap-2"><button type="button" disabled={saving} onClick={onCancel} className="min-h-11 rounded-xl px-4 text-sm">Cancel</button><button type="submit" disabled={saving} className="min-h-11 rounded-xl bg-emerald-900 px-4 text-sm font-medium text-white disabled:opacity-50">{saving?"Saving…":"Save inputs"}</button></div>
  </form>;
}
