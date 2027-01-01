import { useMemo, useSyncExternalStore } from "react";
import { ApiError } from "@/api/client";
import { changeFitness, getFitness } from "@/api/fitness";
import { completeProfile, dayKey } from "@/lib/fitness";
import { currentFitnessUser, fitnessForgotten, projectFitness, queueChanges, readFitness, saveFitness, settleChanges, type SavedFitness } from "@/lib/offlineFitness";
import { shoppingDeadline as deadline } from "@/lib/shoppingDeadline";
import type { FitnessChanges, FitnessDays, FitnessLog, FitnessProfile } from "@/types/fitness";

type Status = "loading" | "ready" | "needsLogin" | "unavailable";
interface View {
  status: Status; profile: Partial<FitnessProfile> | null; days: FitnessDays; today: string;
  /** The last attempt to reach Nook failed, so this is the copy on this device. */
  offline: boolean; pendingCount: number; error: string | null;
}

let saved: SavedFitness | null = null;
let view: View = { status: "loading", profile: null, days: {}, today: dayKey(), offline: false, pendingCount: 0, error: null };
const listeners = new Set<() => void>();

function publish(patch: Partial<View> = {}) {
  view = { ...view, ...patch, ...(saved ? projectFitness(saved) : { profile: null, days: {} }), today: dayKey(),
    pendingCount: saved ? Object.values(saved.pending).reduce((count, fields) => count + Object.keys(fields).length, 0) : 0 };
  for (const listener of listeners) listener();
}
const storageProblem = "This device can't keep changes offline. Stay connected until they are saved.";
/** Another tab may have saved since, so start from storage. Memory is the fallback when storage is off. */
function update(change: (current: SavedFitness) => SavedFitness) {
  if (!saved) return;
  const stored = currentFitnessUser() === saved.user ? readFitness(saved.user) : null;
  saved = change(stored && !unstored ? stored : saved);
  try { saveFitness(saved); unstored = false; } catch { unstored = true; }
}
let unstored = false;

function load() {
  const user = currentFitnessUser();
  saved = user ? readFitness(user) : null;
  publish({ status: saved ? "ready" : "loading", error: null });
}

async function read() {
  const fresh = await deadline(getFitness);
  if (saved?.user !== fresh.user) { saved = readFitness(fresh.user); unstored = false; }
  const { pending } = currentFitnessUser() === fresh.user && !unstored ? readFitness(fresh.user) : saved;
  saved = { ...fresh, pending };
  try { saveFitness(saved); unstored = false; } catch { unstored = true; }
  publish({ status: "ready", offline: false, error: unstored ? storageProblem : null });
}
async function send() {
  // Look again after each round, so a set logged while another was being sent goes out too.
  for (let doc = nextDoc(); saved && doc; doc = nextDoc()) {
    const { user } = saved, fields = saved.pending[doc], set = Object.fromEntries(Object.entries(fields).map(([path, field]) => [path, field.value]));
    try {
      const result = await deadline(signal => changeFitness(user, doc!, set, signal));
      if (saved?.user !== user) return;
      update(current => settleChanges(current, doc!, fields, result));
      publish({ offline: false, ...(unstored ? { error: storageProblem } : {}) });
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 400 || saved?.user !== user) throw error;
      // It will never be accepted, so do not let it block everything after it.
      update(current => settleChanges(current, doc!, fields));
      publish({ error: "Nook refused a change, so it was undone: " + error.message });
    }
  }
}
const nextDoc = () => saved ? Object.keys(saved.pending)[0] : undefined;

let running: Promise<void> | null = null, readAgain = false;
/** Reads the log and sends what is waiting. With sendOnly it skips the read, for a quick save. */
function sync(sendOnly = false): Promise<void> {
  if (running) { readAgain ||= !sendOnly; return running; }
  running = (async () => {
    try {
      if (!sendOnly || !saved || view.status !== "ready") await read();
      await send();
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      if (status === 403) { saved = null; publish({ status: "needsLogin", offline: false }); }
      else if (status === 409) readAgain = sendOnly; // Someone else signed in here. Find out who.
      else if (status === 404) publish({ status: saved ? view.status : "unavailable", offline: true });
      else publish({ status: saved ? "ready" : status === 401 ? "loading" : "unavailable", offline: true });
    }
  })().finally(() => {
    running = null;
    const again = readAgain; readAgain = false;
    if (again) void sync();
    else if (nextDoc() && !view.offline) void sync(true);
  });
  return running;
}

/** Shows the change straight away, keeps it on this device, and sends it when Nook can be reached. */
function change(doc: string, changes: FitnessChanges) {
  if (!saved) return;
  update(current => queueChanges(current, doc, changes));
  publish({ error: unstored ? storageProblem : null });
  void sync(true);
}
function changeMany(docs: Record<string, FitnessChanges>) {
  if (!saved) return;
  update(current => Object.entries(docs).reduce((next, [doc, changes]) => queueChanges(next, doc, changes), current));
  publish({ error: unstored ? storageProblem : null });
  void sync(true);
}

const refresh = () => { void sync(); };
const foreground = () => { if (!document.hidden) refresh(); };
const fromOtherTab = (event: StorageEvent) => { if (event.key?.startsWith("nook:fitness:") || event.key === null) load(); };
const retry = () => { if (!document.hidden && (view.offline || view.pendingCount || view.today !== dayKey())) refresh(); };
let timer = 0;
window.addEventListener(fitnessForgotten, load);
function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    load();
    refresh();
    timer = window.setInterval(retry, 30000);
    window.addEventListener("online", refresh);
    window.addEventListener("storage", fromOtherTab);
    document.addEventListener("visibilitychange", foreground);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    window.clearInterval(timer);
    window.removeEventListener("online", refresh);
    window.removeEventListener("storage", fromOtherTab);
    document.removeEventListener("visibilitychange", foreground);
  };
}

export function useFitness() {
  const state = useSyncExternalStore(subscribe, () => view, () => view);
  const { profile, days, today } = state;
  const log = useMemo<FitnessLog | null>(() => { const complete = completeProfile(profile); return complete && { profile: complete, days, today }; }, [profile, days, today]);
  return { ...state, log, change, changeMany, refresh };
}
