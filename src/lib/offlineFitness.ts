import type { FitnessChanges, FitnessDays, FitnessProfile, FitnessSnapshot } from "@/types/fitness";

/** Changes that still have to reach the server: document, then field path, then the newest value. */
export type PendingFitness = Record<string, Record<string, { value: unknown; token: string }>>;
export interface SavedFitness extends FitnessSnapshot { pending: PendingFitness }

// Each person's log has its own key, and nothing is shown until we know whose turn it is.
const userKey = "nook:fitness:user", dataKey = (user: string) => "nook:fitness:v1:" + user;
export const fitnessForgotten = "nook:fitness-forgotten";
const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);

export function currentFitnessUser() { try { return localStorage.getItem(userKey); } catch { return null; } }
export function readFitness(user: string): SavedFitness {
  const empty: SavedFitness = { user, profile: null, days: {}, pending: {} };
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(dataKey(user)) ?? "null");
    if (!isObject(saved)) return empty;
    return { user, profile: isObject(saved.profile) ? saved.profile as Partial<FitnessProfile> : null,
      days: isObject(saved.days) ? saved.days as FitnessDays : {}, pending: isObject(saved.pending) ? saved.pending as PendingFitness : {} };
  } catch { return empty; }
}
export function saveFitness(saved: SavedFitness) {
  localStorage.setItem(dataKey(saved.user), JSON.stringify(saved));
  localStorage.setItem(userKey, saved.user);
}
/** On sign-in and sign-out. Only changes that were never sent stay behind, for when that person returns. */
export function forgetFitness() {
  try {
    const user = currentFitnessUser();
    if (user) {
      const { pending } = readFitness(user);
      localStorage.removeItem(userKey);
      if (Object.keys(pending).length) localStorage.setItem(dataKey(user), JSON.stringify({ pending }));
      else localStorage.removeItem(dataKey(user));
    }
  } catch { /* Storage may be disabled. */ }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(fitnessForgotten));
}

/** The same rule as FitnessRules.Apply on the server, on a copy. */
export function applyChanges<T extends object>(doc: T, changes: FitnessChanges): T {
  const root = structuredClone(doc) as Record<string, unknown>;
  for (const [path, value] of Object.entries(changes)) {
    const keys = path.split("."), last = keys.pop()!;
    let target: Record<string, unknown> | null = root;
    for (const key of keys) {
      if (!isObject(target[key])) { if (value === null) { target = null; break; } target[key] = {}; }
      target = target[key] as Record<string, unknown>;
    }
    if (!target) continue;
    if (value === null) delete target[last]; else target[last] = value;
  }
  return root as T;
}
const valuesOf = (fields: PendingFitness[string]): FitnessChanges => Object.fromEntries(Object.entries(fields).map(([path, field]) => [path, field.value]));
/** What the person should see: the server's copy with this device's own changes on top. */
export function projectFitness(saved: SavedFitness) {
  let { profile } = saved; const days = { ...saved.days };
  for (const [doc, fields] of Object.entries(saved.pending)) {
    if (doc === "profile") profile = applyChanges(profile ?? {}, valuesOf(fields));
    else days[doc] = applyChanges(days[doc] ?? {}, valuesOf(fields));
  }
  return { profile, days };
}
export function queueChanges(saved: SavedFitness, doc: string, changes: FitnessChanges): SavedFitness {
  const fields = { ...saved.pending[doc] };
  for (const [path, value] of Object.entries(changes)) fields[path] = { value, token: Date.now() + ":" + Math.random() };
  return { ...saved, pending: { ...saved.pending, [doc]: fields } };
}
/** Removes what was sent, but keeps a field that was changed again while the request was on its way. */
export function settleChanges(saved: SavedFitness, doc: string, sent: PendingFitness[string], result?: Record<string, unknown>): SavedFitness {
  const left = Object.fromEntries(Object.entries(saved.pending[doc] ?? {}).filter(([path, field]) => sent[path]?.token !== field.token));
  const pending = { ...saved.pending };
  if (Object.keys(left).length) pending[doc] = left; else delete pending[doc];
  if (!result) return { ...saved, pending };
  return doc === "profile" ? { ...saved, pending, profile: result } : { ...saved, pending, days: { ...saved.days, [doc]: result } };
}
