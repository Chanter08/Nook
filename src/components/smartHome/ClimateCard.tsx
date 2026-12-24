import { useState } from "react";
import { AirVent, ChevronDown, Droplet, Fan, Power, RefreshCw, Snowflake, Sun, type LucideIcon } from "lucide-react";
import type { ClimateCommand, SmartClimate } from "@/api/smartHome";
import { climateIsOn, climateStatus, modeLabel, readModes, temperatureReason, temperatureStep, turnOnMode } from "@/lib/climate";
import DeviceHeader from "./DeviceHeader";
import FanSpeedControl from "./FanSpeedControl";
import SwingControls from "./SwingControls";
import TemperatureDial from "./TemperatureDial";
import TemperatureStepper from "./TemperatureStepper";

const icons: Record<string, LucideIcon> = { cool: Snowflake, heat: Sun, dry: Droplet, fan_only: Fan, auto: RefreshCw, heat_cool: RefreshCw, off: Power };
const outline = "flex min-h-11 items-center justify-center gap-2 rounded-xl border border-stone-200 px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40 dark:border-white/15";
const link = "inline-flex min-h-11 items-center gap-1 text-sm font-medium text-emerald-800 disabled:opacity-40 dark:text-emerald-300";

type Props = {
  device: SmartClimate; disconnected: boolean; pending?: ClimateCommand; error?: string; onCommand: (command: ClimateCommand) => void;
  onReload: () => void; reloading: boolean; reloadWaiting: boolean; reloadNotice?: string;
};
export default function ClimateCard({ device: d, disconnected, pending, error, onCommand, onReload, reloading, reloadWaiting, reloadNotice }: Props) {
  const [open, setOpen] = useState(false);
  const busy = pending !== undefined || reloading;
  const on = climateIsOn(d);
  const locked = disconnected || busy || !d.approved || !d.available;
  const reason = temperatureReason(d);
  const resume = turnOnMode(d, readModes()[d.entityId]);
  const name = <h2 className="break-words font-semibold">{d.name}</h2>;
  const problem = error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-800 dark:bg-red-900/30 dark:text-red-200">{error}</p>;

  if (!d.approved) return <article className="nook-panel min-w-0 rounded-3xl p-4">
    <DeviceHeader Icon={AirVent} name={name} status="Found, not approved yet" on={false} />
    <p className="mt-3 text-xs text-stone-500 dark:text-stone-400">To control it, add this ID to HA_ALLOWED_ENTITIES on the server:</p><code className="mt-1 block break-all text-xs">{d.entityId}</code>
  </article>;

  const reconnect = <button type="button" aria-label={"Reconnect " + d.name} disabled={disconnected || busy || reloadWaiting} onClick={onReload} className={link}>
    <RefreshCw size={16} aria-hidden="true" className={reloading ? "motion-safe:animate-spin" : ""} /> {reloading ? "Reconnecting…" : "Reconnect"}</button>;
  if (!d.available) return <article className="nook-panel min-w-0 rounded-3xl p-4">
    <DeviceHeader Icon={AirVent} name={name} status={reloadNotice ? reloadNotice + " Still not responding." : climateStatus(d)} on={false} action={reconnect} />{problem}
  </article>;

  return <article className="nook-panel min-w-0 rounded-3xl px-4 pb-1.5 pt-4">
    <DeviceHeader Icon={AirVent} name={name} on={on}
      status={reloading ? "Reconnecting…" : pending ? pending.action === "hvac_mode" ? pending.mode === "off" ? "Turning off…" : `Switching to ${modeLabel(pending.mode)}…` : "Applying…" : climateStatus(d)}
      power={on ? d.hvacModes.includes("off") ? { label: "Turn off " + d.name, disabled: locked, onClick: () => onCommand({ action: "hvac_mode", mode: "off" }) } : undefined
        : { label: resume ? `Turn on ${d.name} (${modeLabel(resume)})` : `Choose how to turn on ${d.name}`, disabled: locked, onClick: () => resume ? onCommand({ action: "hvac_mode", mode: resume }) : setOpen(true) }} />
    {problem}
    {!open && on && (reason ? <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">{reason}.</p>
      : <div className="mt-3"><TemperatureStepper device={d} disabled={locked} onChange={temperature => onCommand({ action: "temperature", temperature })} /></div>)}
    {open && <>
      {on && <TemperatureDial target={d.targetTemperature} min={d.minTemperature} max={d.maxTemperature} step={temperatureStep(d)} unit={d.temperatureUnit ?? ""} disabled={locked || reason !== null}
        modeLabel={modeLabel(d.state)} ModeIcon={icons[d.state] ?? AirVent} onChange={temperature => onCommand({ action: "temperature", temperature })} />}
      {on && reason && <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">{reason}.</p>}
      {d.hvacModes.length > 0 && <section className="mt-4" aria-label="Operating mode"><h3 className="mb-2 text-sm font-semibold">{on ? "Mode" : "Choose a mode to turn it on"}</h3>
        <div className="grid grid-cols-3 gap-2">{d.hvacModes.filter(mode => on || mode !== "off").map(mode => {
          const Icon = icons[mode] ?? AirVent;
          return <button key={mode} type="button" disabled={locked} aria-pressed={d.state === mode} onClick={() => { if (d.state !== mode) onCommand({ action: "hvac_mode", mode }); }}
            className={outline + " min-w-0 " + (d.state === mode ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-100" : "hover:bg-stone-50 dark:hover:bg-white/5")}>
            <Icon size={18} className="shrink-0" aria-hidden="true" /><span className="break-words">{modeLabel(mode)}</span></button>;
        })}</div></section>}
      {on && d.fanModes.length > 0 && <FanSpeedControl modes={d.fanModes} mode={d.fanMode} disabled={locked} onChange={mode => onCommand({ action: "fan_mode", mode })} />}
      {on && <SwingControls device={d} disabled={locked} onCommand={onCommand} busy={pending !== undefined} error={error} />}
      <div className="mt-2">{reconnect}{reloadNotice && <span role="status" className="ml-3 text-xs text-stone-500 dark:text-stone-400">{reloadNotice}</span>}</div>
      <details className="text-xs text-stone-500 dark:text-stone-400">
        <summary className="flex min-h-10 cursor-pointer items-center">Technical details</summary>
        <pre className="mb-2 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-stone-50 p-3 dark:bg-white/5">{JSON.stringify(d, null, 2)}</pre>
      </details>
    </>}
    <button type="button" aria-expanded={open} aria-label={(open ? "Fewer controls for " : "All controls for ") + d.name} onClick={() => setOpen(value => !value)} className={link}>
      {open ? "Fewer controls" : "All controls"} <ChevronDown size={16} aria-hidden="true" className={open ? "rotate-180" : ""} /></button>
  </article>;
}
