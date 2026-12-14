import { AirVent, Power, Minus, Plus, Snowflake, Sun, Droplet, Fan, RefreshCw } from "lucide-react";
import type { SmartClimate, ClimateCommand } from "@/api/smartHome";

const modes:Record<string,{label:string;icon:typeof Fan}> = {
  cool:{label:"Cool",icon:Snowflake},heat:{label:"Heat",icon:Sun},dry:{label:"Dry",icon:Droplet},
  fan_only:{label:"Fan",icon:Fan},auto:{label:"Auto",icon:RefreshCw},heat_cool:{label:"Heat / cool",icon:RefreshCw},off:{label:"Off",icon:Power}
};
export default function ClimateCard({device:d,disabled,onCommand}:{device:SmartClimate;disabled:boolean;onCommand:(c:ClimateCommand)=>void}){
  const locked=disabled||!d.approved||!d.available;
  const on=d.available&&d.state!=="off";
  const unit=d.temperatureUnit??"";
  const step=d.temperatureStep&&d.temperatureStep>0?d.temperatureStep:1;
  const target=d.targetTemperature;
  const canAdjust=on&&d.supportsTemperature&&target!==null&&d.minTemperature!==null&&d.maxTemperature!==null&&!["fan_only","heat_cool","dry"].includes(d.state);
  const temperature=(delta:number)=>{if(target!==null)onCommand({action:"temperature",temperature:Number((target+delta*step).toFixed(3))});};
  const btn="flex min-h-11 items-center justify-center rounded-xl border border-stone-200 px-3 text-sm font-medium disabled:opacity-40 dark:border-white/15";
  return <article className="nook-panel rounded-3xl p-4 sm:p-5">
    <div className="flex items-center gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200"><AirVent size={23}/></span>
      <div className="min-w-0 flex-1"><h2 className="break-words font-semibold">{d.name}</h2><p className="text-xs text-stone-500 dark:text-stone-400">{!d.available?"Unavailable":d.state==="off"?"Off":(modes[d.state]?.label??d.state)+(d.hvacAction?" · "+d.hvacAction:"")}</p></div>
      {on&&d.hvacModes.includes("off")&&<button type="button" aria-label={"Turn off "+d.name} disabled={locked} onClick={()=>onCommand({action:"hvac_mode",mode:"off"})} className={btn+" text-emerald-800 dark:text-emerald-300"}><Power size={20}/></button>}
    </div>
    {!d.approved?<div className="mt-4 rounded-xl bg-stone-100 p-3 text-sm dark:bg-white/5"><p>Discovered — approval required to control.</p><code className="mt-1 block break-all text-xs">{d.entityId}</code></div>:<>
      <div className="mt-5 text-center">
        <p className="text-xs text-stone-500 dark:text-stone-400">Room temperature {d.currentTemperature===null?"—":d.currentTemperature+unit}</p>
        <div className="mt-3 flex items-center justify-center gap-5">
          <button type="button" aria-label="Lower target temperature" disabled={locked||!canAdjust||target===null||d.minTemperature===null||target-step<d.minTemperature-0.0001} onClick={()=>temperature(-1)} className={btn}><Minus size={20}/></button>
          <div className="min-w-20"><p className="text-3xl font-semibold tabular-nums text-emerald-900 dark:text-emerald-100">{target===null?"—":target+unit}</p><p className="text-xs text-stone-500 dark:text-stone-400">Target</p></div>
          <button type="button" aria-label="Raise target temperature" disabled={locked||!canAdjust||target===null||d.maxTemperature===null||target+step>d.maxTemperature+0.0001} onClick={()=>temperature(1)} className={btn}><Plus size={20}/></button>
        </div>
      </div>
      {d.hvacModes.length>0&&<div className="mt-5"><p className="mb-2 text-xs font-medium text-stone-500 dark:text-stone-400">{on?"Mode":"Select a mode to turn on"}</p><div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {d.hvacModes.map(mode=>{const Icon=modes[mode]?.icon??AirVent;return <button key={mode} type="button" disabled={locked} aria-pressed={d.state===mode} onClick={()=>onCommand({action:"hvac_mode",mode})} className={btn+" flex-col gap-1 py-2 "+(d.state===mode?"border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-100":"")}><Icon size={18}/><span className="break-words text-xs">{modes[mode]?.label??mode}</span></button>;})}
      </div></div>}
      {d.fanModes.length>0&&<label className="mt-4 flex items-center justify-between gap-3 text-sm"><span>Fan speed</span><select value={d.fanMode??""} disabled={locked||!on} onChange={e=>onCommand({action:"fan_mode",mode:e.target.value})} className="min-h-11 max-w-[60%] rounded-xl border bg-transparent px-3 dark:border-white/15"><option value="" disabled>Select</option>{d.fanModes.map(mode=><option key={mode} value={mode}>{mode}</option>)}</select></label>}
    </>}
  </article>;
}
