import type { FitnessChanges } from "@/types/fitness";
import { sessionIds } from "./fitnessPlan.ts";
import { inLimits, type LimitName } from "./fitness.ts";

type Bag = Record<string, unknown>;
const bag = (value: unknown): Bag => value && typeof value === "object" && !Array.isArray(value) ? value as Bag : {};
const list = (value: unknown) => Array.isArray(value) ? value : [];
const isDay = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const isId = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(value);
const text = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";

function food(value: unknown) {
  const { n, k, p } = bag(value), name = text(n, 120);
  return name && inLimits("k", k) && inLimits("p", p ?? 0) ? { n: name, k, p: p ?? 0 } : null;
}
/**
 * Reads a log exported from the Plates off tracker: { profile, days }. Anything that is not a
 * known field with a possible value is left out. Importing the same log twice changes nothing.
 */
export function readPlatesOff(json: string, today: string): Record<string, FitnessChanges> {
  let source: Bag;
  try { source = bag(JSON.parse(json)); } catch { throw new Error("That isn't a Plates off log. Paste the whole text, from the first { to the last }."); }
  const result: Record<string, FitnessChanges> = {};
  const profile = bag(source.profile), set: FitnessChanges = {};
  for (const name of ["height", "start", "goal", "age", "act", "pace", "adj", "steps", "bench"] as LimitName[]) if (inLimits(name, profile[name])) set[name] = profile[name];
  for (const name of ["startDate", "adjDate"]) if (isDay(profile[name])) set[name] = profile[name];
  if (profile.sex === "m" || profile.sex === "f") set.sex = profile.sex;
  if (typeof profile.knee === "boolean") set.knee = profile.knee;
  const habits = list(profile.habits).map(bag).filter(x => isId(x.id) && text(x.n, 40)).slice(0, 12).map(x => ({ id: x.id, n: text(x.n, 40), ...(x.off === true ? { off: true } : {}) }));
  if (habits.length) set.habits = habits;
  const foods = list(profile.foods).map(food).filter(Boolean).slice(0, 20);
  if (foods.length) set.foods = foods;
  if (Object.keys(set).length) result.profile = set;

  for (const [key, value] of Object.entries(bag(source.days))) {
    if (!isDay(key) || key > today) continue;
    const day = bag(value), s = bag(day.s), changes: FitnessChanges = {};
    for (const name of ["w", "waist", "steps"] as const) if (inLimits(name, day[name])) changes[name] = day[name];
    for (const [id, state] of Object.entries(bag(day.h))) if (isId(id) && typeof state === "boolean") changes["h." + id] = state;
    if (sessionIds.some(id => id === s.t)) changes["s.t"] = s.t;
    if (typeof s.done === "boolean") changes["s.done"] = s.done;
    if (s.knee === "ok" || s.knee === "sore" || s.knee === "bad") changes["s.knee"] = s.knee;
    for (const name of ["min", "km"] as const) if (inLimits(name, s[name])) changes["s." + name] = s[name];
    for (const [id, raw] of Object.entries(bag(s.ex))) {
      if (!isId(id)) continue;
      const lift = bag(raw);
      for (const name of ["kg", "r"] as const) if (inLimits(name, lift[name])) changes[`s.ex.${id}.${name}`] = lift[name];
      if (typeof lift.ok === "boolean") changes[`s.ex.${id}.ok`] = lift.ok;
    }
    // Numbered by position, so a second import replaces each entry instead of adding it again.
    list(day.foods).forEach((raw, index) => { const item = food(raw); if (item) changes["foods.p" + index] = item; });
    if (Object.keys(changes).length) result[key] = changes;
  }
  if (!Object.keys(result).length) throw new Error("There is nothing to bring in from that text.");
  return result;
}
