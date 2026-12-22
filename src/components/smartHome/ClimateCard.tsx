import { AirVent, Power, Snowflake, Sun, Droplet, Fan, RefreshCw, Thermometer, type LucideIcon } from "lucide-react";
import type { SmartClimate, ClimateCommand } from "@/api/smartHome";
import FanSpeedControl from "./FanSpeedControl";
import TemperatureDial from "./TemperatureDial";
import SwingControls from "./SwingControls";

const modes:Record<string,{label:string;icon:LucideIcon}> = {
  cool:{label:"Cool",icon:Snowflake},heat:{label:"Heat",icon:Sun},dry:{label:"Dry",icon:Droplet},
  fan_only:{label:"Fan",icon:Fan},auto:{label:"Auto",icon:RefreshCw},heat_cool:{label:"Heat / cool",icon:RefreshCw},off:{label:"Off",icon:Power}
};
const modeLabel=(mode:string)=>modes[mode]?.label??mode.replaceAll("_"," ");
export default function ClimateCard({device:d,disabled,onCommand,onReload,reloading,reloadDisabled,reloadNotice,commandBusy,airflowError}:{device:SmartClimate;disabled:boolean;onCommand:(c:ClimateCommand)=>void;onReload:()=>void;reloading:boolean;reloadDisabled:boolean;reloadNotice?:string;commandBusy?:boolean;airflowError?:string}){
  const locked=disabled||!d.approved||!d.available;
  const on=d.available&&d.state!=="off";
  const unit=d.temperatureUnit??"";
  const step=d.temperatureStep&&d.temperatureStep>0?d.temperatureStep:1;
  const target=d.targetTemperature;
  const canAdjust=on&&d.supportsTemperature&&target!==null&&d.minTemperature!==null&&d.maxTemperature!==null&&!["fan_only","heat_cool"].includes(d.state);
  const temperatureReason=!d.available?"Device unavailable":!on?"Turn on the AC to adjust the temperature":d.state==="fan_only"?"Fan-only mode has no target temperature":d.state==="heat_cool"?"This mode requires a temperature range":!d.supportsTemperature?"Home Assistant does not report an adjustable target temperature in this mode":target===null?"Home Assistant has not reported a target temperature":d.minTemperature===null||d.maxTemperature===null?"Home Assistant has not reported the temperature limits":null;
  const currentLabel=!d.available?"Unavailable":modeLabel(d.state);
  const CurrentIcon=d.available?(modes[d.state]?.icon??AirVent):AirVent;
  const btn="flex min-h-11 items-center justify-center rounded-xl border border-stone-200 px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40 dark:border-white/15";
  return <article className="nook-panel min-w-0 rounded-3xl p-4 sm:p-5">
    <div className="flex items-center gap-3">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200"><AirVent size={25}/></span>
      <div className="min-w-0 flex-1"><h2 className="break-words text-base font-semibold">{d.name}</h2><p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400"><span className={"h-1.5 w-1.5 rounded-full "+(on?"bg-emerald-600 dark:bg-emerald-400":"bg-stone-400")}/>{!d.available?"Unavailable":d.state==="off"?"Off":d.hvacAction?modeLabel(d.hvacAction):"On"}</p></div>
      {d.approved&&<button type="button" aria-label={"Reload "+d.name+" integration"} title="Reload AC integration in Home Assistant" disabled={reloadDisabled||reloading} onClick={onReload} className={btn+" h-11 w-11 shrink-0 rounded-full text-stone-600 dark:text-stone-300"}><RefreshCw size={18} className={reloading?"motion-safe:animate-spin":""}/></button>}
      {on&&d.hvacModes.includes("off")&&<button type="button" aria-label={"Turn off "+d.name} disabled={locked} onClick={()=>onCommand({action:"hvac_mode",mode:"off"})} className={btn+" h-11 w-11 rounded-full bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"}><Power size={20}/></button>}
    </div>
    {reloading?<p role="status" className="mt-3 text-xs text-stone-500 dark:text-stone-400">Reloading AC integration in Home Assistant…</p>:reloadNotice&&<p role="status" className="mt-3 text-xs text-stone-500 dark:text-stone-400">{reloadNotice} {d.available?"AC is reporting online.":"AC is still unavailable."}</p>}
    {!d.approved?<div className="mt-4 rounded-xl bg-stone-100 p-3 text-sm dark:bg-white/5"><p>Discovered — approval required to control.</p><code className="mt-1 block break-all text-xs">{d.entityId}</code></div>:<>
      <TemperatureDial target={target} min={d.minTemperature} max={d.maxTemperature} step={step} unit={unit} disabled={locked||!canAdjust} modeLabel={currentLabel} ModeIcon={CurrentIcon} onChange={temperature=>onCommand({action:"temperature",temperature})}/>
      {temperatureReason&&<p className="mt-2 text-xs text-stone-500 dark:text-stone-400">{temperatureReason}.</p>}
      <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-stone-50 px-3 py-2.5 dark:bg-white/5"><span className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300"><Thermometer size={16}/>Room temperature</span><span className="text-sm font-semibold tabular-nums text-emerald-900 dark:text-emerald-100">{d.currentTemperature===null?"—":d.currentTemperature+unit}</span></div>
      {d.hvacModes.length>0&&<section className="mt-5" aria-label="Operating mode"><div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">Mode</h3>{!on&&d.available&&<span className="text-xs text-stone-500 dark:text-stone-400">Select to turn on</span>}</div><div className="grid grid-cols-3 gap-2">
        {d.hvacModes.map(mode=>{const Icon=modes[mode]?.icon??AirVent;return <button key={mode} type="button" disabled={locked} aria-pressed={d.state===mode} onClick={()=>{if(d.state!==mode)onCommand({action:"hvac_mode",mode});}} className={btn+" min-w-0 flex-col gap-1.5 py-2.5 "+(d.state===mode?"border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-100":"hover:bg-stone-50 dark:hover:bg-white/5")}><Icon size={19}/><span className="break-words text-xs">{modeLabel(mode)}</span></button>;})}
      </div></section>}
      {d.fanModes.length>0&&<FanSpeedControl modes={d.fanModes} mode={d.fanMode} disabled={locked||!on} onChange={mode=>onCommand({action:"fan_mode",mode})}/>}
      <SwingControls device={d} disabled={locked||!on} onCommand={onCommand} busy={commandBusy&&!reloading} error={airflowError}/>
      <details className="mt-4 text-xs text-stone-500 dark:text-stone-400">
        <summary className="cursor-pointer">Device diagnostics</summary>
        <p className="mt-2">Values reported through the Nook API (requested values may be shown while a command is pending).</p>
        <pre className="mt-2 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-stone-50 p-3 dark:bg-white/5">{JSON.stringify({state:d.state,approved:d.approved,available:d.available,supportsTemperature:d.supportsTemperature,targetTemperature:d.targetTemperature,minTemperature:d.minTemperature,maxTemperature:d.maxTemperature,temperatureStep:d.temperatureStep,temperatureUnit:d.temperatureUnit,fanMode:d.fanMode,fanModes:d.fanModes,swingMode:d.swingMode,swingModes:d.swingModes,swingHorizontalMode:d.swingHorizontalMode,swingHorizontalModes:d.swingHorizontalModes,verticalAirflow:d.verticalAirflow,horizontalAirflow:d.horizontalAirflow},null,2)}</pre>
      </details>
    </>}
  </article>;
}
