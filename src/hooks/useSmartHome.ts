import { useCallback, useEffect, useRef, useState } from "react";
import { getSmartHome, sendClimateCommand, reloadClimateIntegration, type SmartHomeSnapshot, type ClimateCommand, type SmartClimate } from "@/api/smartHome";
import { rememberLastUsed, rememberModes } from "@/lib/climate";

function requestedDevice(device: SmartClimate, command: ClimateCommand): SmartClimate {
  if (command.action === "fan_mode") return { ...device, fanMode: command.mode };
  if (command.action === "swing_mode") return { ...device, swingMode: command.mode };
  if (command.action === "swing_horizontal_mode") return { ...device, swingHorizontalMode: command.mode };
  if (command.action === "airflow_vertical" && device.verticalAirflow) return { ...device, verticalAirflow: { ...device.verticalAirflow, position: command.mode } };
  if (command.action === "airflow_horizontal" && device.horizontalAirflow) return { ...device, horizontalAirflow: { ...device.horizontalAirflow, position: command.mode } };
  if (command.action === "temperature") return { ...device, targetTemperature: command.temperature };
  return device;
}
const without = <T,>(record: Record<string, T>, id: string) => Object.fromEntries(Object.entries(record).filter(([key]) => key !== id)) as Record<string, T>;
const text = (e: unknown, fallback: string) => e instanceof Error ? e.message : fallback;

/** Smart home state. Each AC waits only for its own command, so the others stay usable. */
export function useSmartHome(interval = 10000) {
  const [snapshot, setSnapshot] = useState<SmartHomeSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<Record<string, ClimateCommand>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [reloading, setReloading] = useState<Record<string, true>>({});
  const [reloadNotices, setReloadNotices] = useState<Record<string, string>>({});
  const [reloadCooldowns, setReloadCooldowns] = useState<Record<string, number>>({});
  const reloadTimes = useRef<Record<string, number>>({});
  const active = useRef(false);
  const working = useRef(new Set<string>());
  const inFlight = useRef<AbortController | null>(null);

  const show = useCallback((data: SmartHomeSnapshot) => { rememberModes(data.devices); setSnapshot(data); }, []);
  const refresh = useCallback(async () => {
    // A list read while a command is running could bring back the old setting.
    if (!active.current || working.current.size || inFlight.current) return;
    const controller = new AbortController();
    inFlight.current = controller;
    try {
      const data = await getSmartHome(controller.signal);
      if (!controller.signal.aborted && active.current) { show(data); setError(""); }
    } catch (e) { if (!controller.signal.aborted && active.current) setError(text(e, "Could not refresh devices.")); }
    finally {
      if (inFlight.current === controller) inFlight.current = null;
      if (active.current && !controller.signal.aborted) setLoading(false);
    }
  }, [show]);
  useEffect(() => {
    active.current = true;
    void refresh();
    const update = () => { if (!document.hidden) void refresh(); };
    const timer = window.setInterval(update, interval);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      active.current = false; inFlight.current?.abort(); inFlight.current = null;
      window.clearInterval(timer); window.removeEventListener("focus", update); document.removeEventListener("visibilitychange", update);
    };
  }, [refresh, interval]);

  function start(id: string) {
    working.current.add(id); inFlight.current?.abort(); inFlight.current = null;
    setErrors(old => without(old, id)); setReloadNotices(old => without(old, id));
  }
  async function command(id: string, value: ClimateCommand) {
    if (working.current.has(id) || error) return;
    start(id); rememberLastUsed(id); setPending(old => ({ ...old, [id]: value }));
    try {
      const next = await sendClimateCommand(id, value);
      rememberModes([next]);
      if (active.current) setSnapshot(old => old ? { ...old, devices: old.devices.map(d => d.entityId === id ? next : d) } : old);
    } catch (e) { if (active.current) setErrors(old => ({ ...old, [id]: text(e, "Command failed. Refresh before retrying.") })); }
    finally {
      working.current.delete(id);
      if (active.current) { setPending(old => without(old, id)); void refresh(); }
    }
  }
  async function reload(id: string) {
    if (working.current.has(id) || (reloadTimes.current[id] ?? 0) > Date.now()) return;
    const until = Date.now() + 60000;
    reloadTimes.current[id] = until;
    start(id); setReloadCooldowns(old => ({ ...old, [id]: until })); setReloading(old => ({ ...old, [id]: true }));
    try {
      await reloadClimateIntegration(id);
      if (active.current) setReloadNotices(old => ({ ...old, [id]: "Reconnect requested." }));
    } catch (e) { if (active.current) setErrors(old => ({ ...old, [id]: text(e, "Reconnect failed. Check Home Assistant.") })); }
    finally {
      working.current.delete(id);
      if (active.current) { setReloading(old => without(old, id)); void refresh(); }
    }
  }
  useEffect(() => {
    if (!Object.keys(reloadCooldowns).length) return;
    const next = Math.min(...Object.values(reloadCooldowns));
    const timer = window.setTimeout(() => setReloadCooldowns(old => Object.fromEntries(Object.entries(old).filter(([, until]) => until > Date.now()))), Math.max(0, next - Date.now()));
    return () => window.clearTimeout(timer);
  }, [reloadCooldowns]);

  const displayed = snapshot && { ...snapshot, devices: snapshot.devices.map(d => pending[d.entityId] ? requestedDevice(d, pending[d.entityId]) : d) };
  return { snapshot: displayed, loading, error, pending, errors, refresh, command, reload, reloading, reloadNotices, reloadCooldowns };
}
