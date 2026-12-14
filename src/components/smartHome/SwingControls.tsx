import { ArrowDownUp, ArrowLeftRight, Move, Pause, AirVent, type LucideIcon } from "lucide-react";
import type { SmartClimate, ClimateCommand, AirflowPosition } from "@/api/smartHome";

function SwingGroup({title,modes,current,disabled,axis,onChange}:{title:string;modes:string[];current?:string|null;disabled:boolean;axis:"combined"|"vertical"|"horizontal";onChange:(mode:string)=>void}){
  const label=(mode:string)=>mode==="off"?"Off":mode==="on"?"On":mode==="vertical"?"Vertical":mode==="horizontal"?"Horizontal":mode==="both"?"Both":mode.replaceAll("_"," ").replace(/^./,c=>c.toUpperCase());
  const icon=(mode:string):LucideIcon=>mode==="off"?Pause:mode==="both"?Move:mode==="horizontal"||axis==="horizontal"?ArrowLeftRight:mode==="vertical"||axis==="vertical"?ArrowDownUp:AirVent;
  return <div className="space-y-2" role="group" aria-label={title}>
    <div className="flex items-center justify-between gap-2"><h4 className="text-xs font-medium text-stone-600 dark:text-stone-300">{title}</h4><span className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">{current==null?"Unknown":label(current)}</span></div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {modes.map(mode=>{const Icon=icon(mode);return <button key={mode} type="button" aria-label={title+": "+label(mode)} aria-pressed={mode===current} disabled={disabled} onClick={()=>{if(mode!==current)onChange(mode);}} className={"flex min-h-12 min-w-0 flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40 "+(mode===current?"border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-100":"border-stone-200 hover:bg-stone-50 dark:border-white/15 dark:hover:bg-white/5")}><Icon size={20}/><span className="break-words text-center">{label(mode)}</span></button>;})}
    </div>
  </div>;
}
function FixedDirection({setting,axis,disabled,onChange}:{setting:AirflowPosition;axis:"vertical"|"horizontal";disabled:boolean;onChange:(position:string)=>void}){
  const title=axis==="vertical"?"Fixed vertical angle":"Fixed horizontal angle";
  const Icon=axis==="vertical"?ArrowDownUp:ArrowLeftRight;
  const label=(position:string)=>position.replace(/^pos(?:ition)?[_ ]?(\d+)$/i,"Position $1").replaceAll("_"," ").replace(/^./,c=>c.toUpperCase());
  return <div className="space-y-2" role="group" aria-label={title}>
    <div className="flex items-center justify-between gap-2"><h4 className="flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-300"><Icon size={16}/>{title}</h4><span className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">{setting.available?(setting.position?label(setting.position):"Unknown"):"Unavailable"}</span></div>
    <div className="flex flex-wrap gap-2">{setting.positions.map(position=><button type="button" key={position} aria-pressed={setting.position===position} disabled={disabled||!setting.available} onClick={()=>{if(position!==setting.position)onChange(position);}} className={"min-h-12 flex-1 basis-[72px] rounded-xl border px-2 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40 "+(setting.position===position?"border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-100":"border-stone-200 dark:border-white/15")}>{label(position)}</button>)}</div>
  </div>;
}
export default function SwingControls({device,disabled,onCommand}:{device:SmartClimate;disabled:boolean;onCommand:(command:ClimateCommand)=>void}){
  const modes=[...new Set(device.swingModes??[])], horizontal=[...new Set(device.swingHorizontalModes??[])];
  if(!modes.length&&!horizontal.length&&!device.verticalAirflow&&!device.horizontalAirflow)return null;
  return <section className="mt-5 space-y-3 border-t border-stone-100 pt-4 dark:border-white/10" aria-label="Swing controls">
    <h3 className="flex items-center gap-2 text-sm font-semibold"><AirVent size={17}/>Swing</h3>
    {!!modes.length&&<SwingGroup title={horizontal.length?"Vertical swing":"Airflow direction"} modes={modes} current={device.swingMode} disabled={disabled} axis={horizontal.length?"vertical":"combined"} onChange={mode=>onCommand({action:"swing_mode",mode})}/>}
    {!!horizontal.length&&<SwingGroup title="Horizontal swing" modes={horizontal} current={device.swingHorizontalMode} disabled={disabled} axis="horizontal" onChange={mode=>onCommand({action:"swing_horizontal_mode",mode})}/>}
    {device.verticalAirflow&&<FixedDirection setting={device.verticalAirflow} axis="vertical" disabled={disabled} onChange={mode=>onCommand({action:"airflow_vertical",mode})}/>}
    {device.horizontalAirflow&&<FixedDirection setting={device.horizontalAirflow} axis="horizontal" disabled={disabled} onChange={mode=>onCommand({action:"airflow_horizontal",mode})}/>}
    {(device.verticalAirflow||device.horizontalAirflow)&&<p className="text-xs text-stone-500 dark:text-stone-400">For a fixed direction, turn off swing for that axis if needed. Available positions are reported by Home Assistant.</p>}
  </section>;
}
