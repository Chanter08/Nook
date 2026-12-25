import { useState } from "react";
import { RotateCcw } from "lucide-react";
import type { HdmiInputPreference } from "@/api/smartHome";
import { inputIcons } from "@/lib/hdmiInputs";

export default function HdmiInputEditor({sources,preferences,onSave,onCancel}:{sources:string[];preferences:HdmiInputPreference[];onSave:(input:HdmiInputPreference[])=>Promise<void>;onCancel:()=>void}){
  const [draft,setDraft]=useState<HdmiInputPreference[]>(()=>sources.map(source=>{
    const saved=preferences.find(p=>p.source===source);
    return {source,label:saved?.label??"",icon:saved?.icon??"cable"};
  }));
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const change=(source:string,patch:Partial<HdmiInputPreference>)=>setDraft(old=>old.map(p=>p.source===source?{...p,...patch}:p));
  return <form className="nook-card mt-4 space-y-3 rounded-2xl p-3" onSubmit={async e=>{
    e.preventDefault();if(saving)return;setSaving(true);setError("");
    try{await onSave(draft);}catch(e){setError(e instanceof Error?e.message:"Could not save input names.");}finally{setSaving(false);}
  }}>
    <p className="text-xs text-stone-500 dark:text-stone-400">Rename inputs and choose their icons. Leave the name blank to use the original HDMI source.</p>
    {draft.map(p=>{const Icon=(inputIcons[p.icon]??inputIcons.cable).Icon;return <fieldset key={p.source} disabled={saving} className="space-y-2 border-t border-line pt-3">
      <legend className="px-1 text-xs font-semibold">{p.source}</legend>
      <div className="flex items-center gap-2"><Icon size={20} className="shrink-0 text-emerald-700 dark:text-emerald-300"/><input aria-label={p.source+" name"} maxLength={40} value={p.label} placeholder={p.source} onChange={e=>change(p.source,{label:e.target.value})} className="nook-field h-11 min-w-0 flex-1 rounded-xl px-3"/><button type="button" aria-label={"Reset "+p.source} onClick={()=>change(p.source,{label:"",icon:"cable"})} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-stone-500 dark:text-stone-400"><RotateCcw size={17}/></button></div>
      <div className="grid grid-cols-6 gap-1.5" role="group" aria-label={p.source+" icon"}>{Object.entries(inputIcons).map(([id,{label,Icon:Choice}])=><button type="button" key={id} title={label} aria-label={label} aria-pressed={p.icon===id} onClick={()=>change(p.source,{icon:id})} className={"flex min-h-10 items-center justify-center rounded-lg "+(p.icon===id?"bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100":"bg-fill text-stone-500 dark:text-stone-400")}><Choice size={18}/></button>)}</div>
    </fieldset>;})}
    {error&&<p role="alert" className="text-xs text-red-700 dark:text-red-300">{error}</p>}
    <div className="flex justify-end gap-2"><button type="button" disabled={saving} onClick={onCancel} className="nook-fill min-h-11 rounded-full px-5 text-sm font-medium">Cancel</button><button type="submit" disabled={saving} className="nook-primary min-h-11 rounded-full px-5 text-sm font-semibold disabled:opacity-50">{saving?"Saving…":"Save inputs"}</button></div>
  </form>;
}
