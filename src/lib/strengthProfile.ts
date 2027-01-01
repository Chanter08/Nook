import type { FitnessLog } from "@/types/fitness";
import type { Workout, WorkoutSet } from "@/types/workouts";
import { exerciseById, exerciseByName, muscles, type LogKind, type Muscle } from "./exerciseCatalogue.ts";
import { addDays, currentWeight, daysBetween, oneDecimal, phaseOf, showDay, showPace, weekNumber } from "./fitness.ts";
import { exercises, sessions } from "./fitnessPlan.ts";

/** The best set in some period. Score only compares sets of the same exercise. */
export interface Best { set: WorkoutSet; date: string; score: number }
export interface Level {
  key: string; /** From exerciseCatalogue.ts, or undefined for an exercise it does not know. */ id?: string;
  name: string; kind: LogKind; main: Muscle[];
  sessions: number; last: string;
  /** The best of the last six weeks in which it was trained, and the best ever. */
  recent: Best; best: Best;
  /** below: 10% or more under the best ever. flat: no progress against the twelve weeks before. */
  state: "best" | "below" | "flat" | "steady";
}
/** What stands out. Ids and muscles are there so a later version can adjust the next session from them. */
export interface Finding { kind: "break" | "rhythm" | "below" | "flat" | "muscles" | "hamstrings" | "fine"; title: string; text: string; /** One for each exercise. */ lines?: string[]; exercises?: string[]; muscles?: Muscle[] }
export interface StrengthProfile {
  workouts: number; first: string; last: string; perWeek: number;
  levels: Level[]; findings: Finding[];
  /** Hard sets a week. Null when none of the exercises are known. */
  sets: { muscle: Muscle; perWeek: number }[] | null; unknown: string[];
}

const recentDays = 42, loadDays = 56;
/** Below this many hard sets a week a muscle counts as getting little work. */
export const fewSets = 5;
const legs = new Set<Muscle>(["quads", "hamstrings", "glutes", "calves"]);

/** What was logged in Nook itself, as workouts. Days that were also logged in the other app are left out, or they would count twice. */
export function nookWorkouts(log: FitnessLog, imported: Workout[]): Workout[] {
  const taken = new Set(imported.map(x => x.start.slice(0, 10)));
  return Object.entries(log.days).flatMap(([date, { s }]) => {
    if (!s || taken.has(date) || date > log.today) return [];
    const count = phaseOf(Math.max(1, weekNumber(log, date))).sets;
    // Nook keeps one working set per lift, done for every set of that week's plan.
    const lifts = Object.entries(s.ex ?? {}).flatMap(([id, lift]) => lift.r && exercises[id] ? [{ name: exercises[id].name,
      sets: Array.from({ length: count }, (): WorkoutSet => exercises[id].seconds ? { seconds: lift.r } : { kg: lift.kg, reps: lift.r }) }] : []);
    const cardio = s.km && s.t && sessions[s.t].cardio ? [{ name: s.t === "run" ? "Running" : "Cycling", sets: [{ km: s.km, seconds: s.min && Math.round(s.min * 60) }] }] : [];
    return lifts.length + cardio.length ? [{ start: date + "T12:00", exercises: [...lifts, ...cardio] }] : [];
  });
}

/** Most a person could lift once, by the Epley formula. It gets unreliable above 12 reps, so more do not add to it. */
export const estimatedMax = (kg: number, reps: number) => reps <= 1 ? kg : kg * (1 + Math.min(reps, 12) / 30);
function scoreOf(kind: LogKind, set: WorkoutSet, weight: number) {
  const { kg = 0, reps = 0, seconds = 0, km = 0 } = set;
  if (kind === "time") return seconds;
  if (kind === "distance") return km;
  if (!reps) return 0;
  return kind === "weight" ? estimatedMax(kg, reps) : Math.max(0, kind === "assisted" ? weight - kg : weight + kg) * (1 + reps / 30);
}
function kindOf(sets: WorkoutSet[], listed?: LogKind): LogKind {
  const any = (name: "kg" | "reps" | "km" | "seconds") => sets.some(set => set[name]);
  if (any("reps")) return listed === "assisted" ? "assisted" : listed === "body" || !any("kg") ? "body" : "weight";
  return any("km") ? "distance" : "time";
}
/** "60 kg × 8", "12 reps", "45 s" or "5 km at 5:24 per km". */
export function showSet(kind: LogKind, set: WorkoutSet) {
  const kg = (n: number) => Number(n.toFixed(1)) + " kg";
  if (kind === "time") return set.seconds! < 120 ? set.seconds + " s" : showPace(set.seconds! / 60) + " min";
  if (kind === "distance") return Number(set.km!.toFixed(2)) + " km" + (set.seconds ? ` at ${showPace(set.seconds / 60 / set.km!)} per km` : "");
  if (kind === "weight") return `${kg(set.kg ?? 0)} × ${set.reps}`;
  return `${set.reps} ${set.reps === 1 ? "rep" : "reps"}` + (set.kg ? kind === "assisted" ? ` with ${kg(set.kg)} help` : ` with ${kg(set.kg)} added` : "");
}

function levelsOf(workouts: Workout[], weight: number): Level[] {
  const groups = new Map<string, { name: string; days: { date: string; sets: WorkoutSet[] }[] }>();
  for (const workout of workouts) for (const { name, sets } of workout.exercises) {
    const known = exerciseByName(name), key = known?.id ?? "own:" + name.toLowerCase();
    if (!groups.has(key)) groups.set(key, { name: known ? exercises[known.id]?.name ?? known.name : name, days: [] });
    groups.get(key)!.days.push({ date: workout.start.slice(0, 10), sets: sets.filter(set => set.kind !== "warmup") });
  }
  return [...groups].flatMap(([key, { name, days }]) => {
    const known = exerciseById(key), kind = kindOf(days.flatMap(day => day.sets), known?.log);
    const tops = days.flatMap(({ date, sets }): Best[] => {
      const scored = sets.map(set => ({ set, date, score: scoreOf(kind, set, weight) })).filter(x => x.score > 0);
      return scored.length ? [scored.reduce((a, b) => b.score > a.score ? b : a)] : [];
    });
    if (!tops.length) return [];
    const top = (list: Best[]) => list.reduce((a, b) => b.score >= a.score ? b : a), last = tops.at(-1)!.date;
    const recentFrom = addDays(last, -recentDays), now = tops.filter(x => x.date > recentFrom), earlier = tops.filter(x => x.date <= recentFrom && x.date > addDays(recentFrom, -2 * recentDays));
    const recent = top(now), best = top(tops);
    const state = recent.score < best.score * .9 ? "below" : now.length >= 3 && earlier.length >= 3 && recent.score <= top(earlier).score * 1.01 ? "flat" : recent.score >= best.score && tops.length > 1 ? "best" : "steady";
    return [{ key, id: known?.id, name, kind, main: known?.main ?? [], sessions: tops.length, last, recent, best, state } satisfies Level];
  });
}

const list = (items: string[]) => items.length < 2 ? items.join("") : items.slice(0, -1).join(", ") + " and " + items.at(-1);
const day = (key: string) => showDay(key, { day: "numeric", month: "short", year: "numeric" });

/** What the person can do and where there is room, from everything they logged. Null when there is nothing to go on. */
export function strengthProfile(log: FitnessLog, imported: Workout[]): StrengthProfile | null {
  const workouts = [...imported, ...nookWorkouts(log, imported)].sort((a, b) => a.start.localeCompare(b.start));
  if (!workouts.length) return null;
  const first = workouts[0].start.slice(0, 10), last = workouts.at(-1)!.start.slice(0, 10), knee = log.profile.knee === true;
  const from = addDays(last, -loadDays), lately = workouts.filter(x => x.start.slice(0, 10) > from);
  const weeks = Math.min(loadDays, Math.max(7, daysBetween(last, first) + 1)) / 7;

  // Something tried once, or dropped over a year ago, says little about now.
  const levels = levelsOf(workouts, currentWeight(log) ?? log.profile.start).filter(x => x.sessions > 1 && daysBetween(last, x.last) <= 365).sort((a, b) => b.sessions - a.sessions);

  const load = new Map<Muscle, number>(), unknown = new Set<string>();
  for (const { exercises: done } of lately) for (const { name, sets } of done) {
    const known = exerciseByName(name), hard = sets.filter(set => set.kind !== "warmup").length;
    if (!known) { unknown.add(name); continue; }
    for (const muscle of known.main) load.set(muscle, (load.get(muscle) ?? 0) + hard);
    for (const muscle of known.helps ?? []) load.set(muscle, (load.get(muscle) ?? 0) + hard / 2);
  }
  const sets = load.size ? (Object.keys(muscles) as Muscle[]).map(muscle => ({ muscle, perWeek: (load.get(muscle) ?? 0) / weeks })) : null;
  const setsFor = (muscle: Muscle) => sets?.find(x => x.muscle === muscle)?.perWeek ?? 0;

  const findings: Finding[] = [], away = daysBetween(log.today, last);
  if (away >= 21) findings.push({ kind: "break", title: `Your last workout was ${Math.round(away / 7)} weeks ago`,
    text: "These numbers show where you were, not where to start. Begin lighter, leave 3 or 4 reps in every set, and build back over a few weeks." });
  const perWeek = lately.length / weeks, seldom = workouts.length >= 8 && perWeek < 1.5;
  if (seldom) findings.push({ kind: "rhythm", title: `You trained ${lately.length} ${lately.length === 1 ? "time" : "times"} in your last ${Math.round(weeks)} weeks of training`,
    text: "Training more regularly will do more than any change of exercise or weight. Two or three sessions a week is enough." });
  // An old leg record is no target for a knee that is being protected.
  const upper = levels.filter(x => x.kind !== "distance" && x.sessions >= 4 && !(knee && x.main.some(muscle => legs.has(muscle))));
  // A drop of over 40% is more likely another gym's machine, or a typing mistake, than lost strength.
  const below = upper.filter(x => x.state === "below" && x.recent.score > x.best.score * .6).slice(0, 3), flat = upper.filter(x => x.state === "flat").slice(0, 3);
  if (below.length) findings.push({ kind: "below", title: "You have lifted more before", exercises: below.map(x => x.key),
    lines: below.map(x => `${x.name}: ${showSet(x.kind, x.recent.set)} lately, ${showSet(x.kind, x.best.set)} in ${showDay(x.best.date, { month: "short", year: "numeric" })}`), text: "Strength you had before usually comes back faster than new strength." });
  if (flat.length) findings.push({ kind: "flat", title: `No progress lately on ${list(flat.map(x => x.name.toLowerCase()))}`, exercises: flat.map(x => x.key),
    text: "The last six weeks were no better than the twelve before. While losing weight, holding steady is a good result. To move on, add a rep or a few seconds first, and weight after that." });
  // With few workouts every muscle gets little work, so then only name the ones that got none.
  const few = sets?.filter(x => (seldom ? x.perWeek === 0 : x.perWeek < fewSets) && !(knee && x.muscle === "quads")).sort((a, b) => a.perWeek - b.perWeek).slice(0, 4) ?? [];
  if (few.length) findings.push({ kind: "muscles", title: `${few.length === 1 ? "This got" : "These got"} ${seldom ? "no" : "little"} work: ${list(few.map(x => muscles[x.muscle].toLowerCase()))}`, muscles: few.map(x => x.muscle),
    text: `${seldom ? "Nothing" : `Under ${fewSets} hard sets a week`} in your last ${Math.round(weeks) === 1 ? "week" : Math.round(weeks) + " weeks"} of training. Around 10 hard sets a week is a common aim for building muscle.` });
  if (knee && setsFor("quads") > setsFor("hamstrings")) findings.push({ kind: "hamstrings", title: "Your hamstrings get less work than your quads", muscles: ["hamstrings"],
    text: `${oneDecimal(setsFor("hamstrings"))} against ${oneDecimal(setsFor("quads"))} hard sets a week. Strong hamstrings help steady the knee, so keep the curls and hip hinges in every week.` });
  if (!findings.some(x => x.kind !== "break")) findings.push({ kind: "fine", title: "Nothing stands out", text: workouts.length < 8 ? "There are only a few workouts to go on so far." : "No lift is far below its best, and every muscle gets regular work." });

  return { workouts: workouts.length, first, last, perWeek, levels, findings, sets, unknown: [...unknown] };
}
export const periodText = (profile: StrengthProfile) => profile.first === profile.last ? day(profile.first) : `${day(profile.first)} to ${day(profile.last)}`;
