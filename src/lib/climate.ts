import type { SmartClimate, SmartHomeSnapshot } from "@/api/smartHome";
import { snapTemperature } from "./temperatureDial.ts";

const labels: Record<string, string> = {
  cool: "Cool", heat: "Heat", dry: "Dry", fan_only: "Fan", auto: "Auto", heat_cool: "Heat / cool", off: "Off",
  heating: "Heating", cooling: "Cooling", drying: "Drying", fan: "Fan on",
};
export const modeLabel = (mode: string) => labels[mode] ?? mode.replaceAll("_", " ");
export const climateIsOn = (d: SmartClimate) => d.available && d.state !== "off";

/** "Heating · 19.5°C inside" */
export function climateStatus(d: SmartClimate) {
  if (!d.available) return "Not responding";
  const doing = d.state === "off" ? "Off" : d.hvacAction === "idle" ? modeLabel(d.state) + ", idle" : modeLabel(d.hvacAction && d.hvacAction !== "off" ? d.hvacAction : d.state);
  return doing + (d.currentTemperature === null ? "" : ` · ${d.currentTemperature}${d.temperatureUnit ?? ""} inside`);
}

/** Why the temperature cannot be changed right now, or null when it can. */
export function temperatureReason(d: SmartClimate) {
  if (!d.available) return "Device unavailable";
  if (d.state === "off") return "Turn on the AC to adjust the temperature";
  if (d.state === "fan_only") return "Fan-only mode has no target temperature";
  if (d.state === "heat_cool") return "This mode requires a temperature range";
  if (!d.supportsTemperature) return "Home Assistant does not report an adjustable target temperature in this mode";
  if (d.targetTemperature === null) return "Home Assistant has not reported a target temperature";
  if (d.minTemperature === null || d.maxTemperature === null) return "Home Assistant has not reported the temperature limits";
  return null;
}
export const temperatureStep = (d: SmartClimate) => d.temperatureStep && d.temperatureStep > 0 ? d.temperatureStep : 1;
export function nudgeTemperature(d: SmartClimate, from: number, direction: 1 | -1) {
  return snapTemperature(from + direction * temperatureStep(d), d.minTemperature ?? from, d.maxTemperature ?? from, temperatureStep(d));
}

/** The mode this AC last ran in, if it still offers it. Nook never guesses between heating and cooling. */
export const turnOnMode = (d: SmartClimate, remembered: string | undefined) =>
  remembered && remembered !== "off" && d.hvacModes.includes(remembered) ? remembered : null;

/** The AC worth showing on Home: one that is running, else the one last used, else any that responds. */
export function homeClimate(devices: SmartClimate[], lastUsed: string | null) {
  const usable = devices.filter(d => d.approved);
  const recent = usable.find(d => d.entityId === lastUsed);
  const running = usable.filter(climateIsOn);
  return (recent && climateIsOn(recent) ? recent : running[0]) ?? (recent?.available ? recent : undefined) ?? usable.find(d => d.available) ?? usable[0] ?? null;
}

/** "3 devices on · 1 not responding" */
export function describeSmartHome({ devices, televisions = [], syncBoxes = [] }: SmartHomeSnapshot) {
  const on = devices.filter(climateIsOn).length + televisions.filter(tv => tv.available && !["off", "standby"].includes(tv.state)).length
    + syncBoxes.filter(box => box.powerAvailable && box.powerState === "on").length;
  // A television that is switched off often reports as unavailable, so only ACs count here.
  const missing = devices.filter(d => d.approved && !d.available).length;
  return [on === 0 ? "Everything is off" : `${on} ${on === 1 ? "device" : "devices"} on`, missing ? `${missing} not responding` : ""].filter(Boolean).join(" · ");
}

const modesKey = "nook:ac-modes", usedKey = "nook:ac-last-used";
export function readModes(): Record<string, string> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(modesKey) ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, string> : {};
  } catch { return {}; }
}
export function rememberModes(devices: SmartClimate[]) {
  const old = readModes();
  const changed = devices.filter(d => climateIsOn(d) && old[d.entityId] !== d.state);
  if (!changed.length) return;
  try { localStorage.setItem(modesKey, JSON.stringify({ ...old, ...Object.fromEntries(changed.map(d => [d.entityId, d.state])) })); } catch { /* Storage may be disabled. */ }
}
export function readLastUsed() { try { return localStorage.getItem(usedKey); } catch { return null; } }
export function rememberLastUsed(id: string) { try { localStorage.setItem(usedKey, id); } catch { /* Storage may be disabled. */ } }
