import { AirVent, ChevronRight, HousePlug, Tv } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useSmartHome } from "@/hooks/useSmartHome";
import { climateIsOn, climateStatus, describeSmartHome, homeClimate, modeLabel, readLastUsed, readModes, temperatureReason, turnOnMode } from "@/lib/climate";
import DeviceHeader from "./DeviceHeader";
import TemperatureStepper from "./TemperatureStepper";

/** Home's Smart Home tile, with quick controls for the AC in use. */
export default function SmartHomeSummary() {
  const navigate = useNavigate();
  const { snapshot, error, pending, errors, command } = useSmartHome(30000);
  if ((!snapshot && !error) || (snapshot && !snapshot.configured)) return null;
  const device = snapshot ? homeClimate(snapshot.devices, readLastUsed()) : null;

  if (!snapshot || error || !device?.available) return <Link to="/smart-home" className="nook-panel flex min-w-0 items-center gap-3 rounded-3xl p-4">
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">{snapshot?.televisions?.length && !device ? <Tv size={22} /> : <HousePlug size={22} />}</span>
    <span className="min-w-0 flex-1"><span className="block font-semibold">Smart Home</span>
      <span className="block break-words text-xs text-stone-500 dark:text-stone-400">{error || !snapshot ? "Connection unavailable" : describeSmartHome(snapshot)}</span></span>
    <ChevronRight size={19} className="shrink-0 text-emerald-800 dark:text-emerald-300" />
  </Link>;

  const id = device.entityId, on = climateIsOn(device), change = pending[id], locked = change !== undefined;
  const resume = turnOnMode(device, readModes()[id]);
  return <section aria-label="Smart Home" className="nook-panel min-w-0 rounded-3xl p-4">
    <DeviceHeader Icon={AirVent} on={on}
      name={<Link to="/smart-home" className="flex min-h-6 items-center gap-1 font-semibold"><span className="min-w-0 break-words">{device.name}</span><ChevronRight size={17} aria-hidden="true" className="shrink-0 text-emerald-800 dark:text-emerald-300" /><span className="sr-only">, open Smart Home</span></Link>}
      status={change ? change.action === "hvac_mode" ? change.mode === "off" ? "Turning off…" : `Switching to ${modeLabel(change.mode)}…` : "Applying…" : climateStatus(device)}
      power={on ? device.hvacModes.includes("off") ? { label: "Turn off " + device.name, disabled: locked, onClick: () => void command(id, { action: "hvac_mode", mode: "off" }) } : undefined
        : { label: resume ? `Turn on ${device.name} (${modeLabel(resume)})` : `Choose how to turn on ${device.name}`, disabled: locked, onClick: () => { if (resume) void command(id, { action: "hvac_mode", mode: resume }); else navigate("/smart-home"); } }} />
    {errors[id] && <p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-300">{errors[id]}</p>}
    {on && !temperatureReason(device) && <div className="mt-3"><TemperatureStepper device={device} disabled={locked} onChange={temperature => void command(id, { action: "temperature", temperature })} /></div>}
  </section>;
}
