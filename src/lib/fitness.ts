import type { FitnessDay, FitnessLog, FitnessProfile, Food, Habit, SessionId } from "@/types/fitness";
import { areaName, describePain, isArea } from "./pain.ts";
import { bikeMinutes, defaultHabits, exercises, phases, runKm, sessions, weekSchedule } from "./fitnessPlan.ts";

// ---------- Dates: local calendar days as "2027-01-04" ----------
export const dayKey = (d = new Date()) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
export const dayDate = (key: string) => new Date(key + "T12:00:00");
export function addDays(key: string, count: number) { const d = dayDate(key); d.setDate(d.getDate() + count); return dayKey(d); }
export const daysBetween = (later: string, earlier: string) => Math.round((dayDate(later).getTime() - dayDate(earlier).getTime()) / 864e5);
export const mondayOf = (key: string) => addDays(key, -((dayDate(key).getDay() + 6) % 7));
export const showDay = (key: string, options: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) => dayDate(key).toLocaleDateString("en-GB", options);

// ---------- Numbers ----------
export const whole = (n: number) => Math.round(n).toLocaleString("en-GB");
export const oneDecimal = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
export const showPace = (minutes: number) => { const s = Math.round(minutes * 60); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
/** Accepts a decimal comma. Undefined when it is not a number. */
export function parseNumber(text: string) { const n = Number(text.trim().replace(",", ".")); return text.trim() && Number.isFinite(n) ? n : undefined; }
/** Minutes from "28:30" or "28.5". */
export function parseMinutes(text: string) {
  const match = /^(\d{1,3}):([0-5]\d)$/.exec(text.trim());
  return match ? Math.round((Number(match[1]) + Number(match[2]) / 60) * 100) / 100 : parseNumber(text);
}

/** Lowest and highest value of each field. The server (FitnessRules.cs) has the same limits. */
export const limits = {
  w: [40, 300], waist: [50, 200], steps: [0, 100000], age: [18, 90], height: [130, 220], start: [40, 300], goal: [45, 250],
  kg: [0, 500], r: [0, 600], min: [0, 600], km: [0, 100], k: [0, 5000], p: [0, 400], bench: [10, 90], act: [1.2, 2], pace: [.05, .35], adj: [-1500, 1500],
} as const;
export type LimitName = keyof typeof limits;
const wholeOnly = new Set<LimitName>(["steps", "age", "r", "adj"]);
export const inLimits = (name: LimitName, n: unknown): n is number =>
  typeof n === "number" && n >= limits[name][0] && n <= limits[name][1] && (!wholeOnly.has(name) || Number.isInteger(n));

// ---------- Profile ----------
export const profileDefaults = { act: 1.4, pace: .22, steps: 7000, habits: defaultHabits, foods: [] as Food[] };
/** Null until the four things the plan cannot guess are filled in. */
export function completeProfile(saved: Partial<FitnessProfile> | null): FitnessProfile | null {
  return saved?.height && saved.start && saved.goal && saved.startDate ? { ...profileDefaults, ...saved } as FitnessProfile : null;
}
export function goalProblem(height: number, start: number, goal: number) {
  if (goal >= start) return "The goal has to be below the start weight.";
  return goal < 18.5 * (height / 100) ** 2 ? "That goal is below a healthy weight for your height." : null;
}

// ---------- Weight and targets ----------
export const dayOf = (log: FitnessLog, key: string): FitnessDay => log.days[key] ?? {};
export function average(log: FitnessLog, end: string, span = 7) {
  let sum = 0, count = 0;
  for (let i = 0; i < span; i++) { const w = dayOf(log, addDays(end, -i)).w; if (w) { sum += w; count++; } }
  return count ? { value: sum / count, count } : null;
}
export const weighDays = (log: FitnessLog) => Object.keys(log.days).filter(key => log.days[key].w && key <= log.today).sort();
export function currentWeight(log: FitnessLog) { const last = weighDays(log).at(-1); return last ? average(log, last)!.value : null; }

/** Mifflin-St Jeor. Without age or sex it uses 30 years and the middle of both formulas. */
export function energy(profile: FitnessProfile, weight: number) {
  const rest = 10 * weight + 6.25 * profile.height - 5 * (profile.age ?? 30) + (profile.sex === "m" ? 5 : profile.sex === "f" ? -161 : -78);
  return { rest, total: rest * profile.act };
}
export const calorieFloor = 1500;
export function targets(log: FitnessLog) {
  const { profile } = log, now = currentWeight(log) ?? profile.start;
  // Recalculated for every 2.5 kg lost, so the target does not move with each weigh-in.
  const lost = Math.max(0, Math.floor((profile.start - now) / 2.5) * 2.5), use = energy(profile, profile.start - lost);
  const raw = use.total * (1 - profile.pace) + (profile.adj ?? 0);
  const kcal = Math.max(calorieFloor, Math.round(raw / 50) * 50), protein = Math.round(profile.goal * 2 / 5) * 5, fat = Math.round(profile.goal * .8 / 5) * 5;
  return { ...use, kcal, protein, fat, carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4 / 5) * 5), weeklyLoss: (use.total - kcal) * 7 / 7700 };
}
/** The planned weight at the start of each week until the goal. */
export function planLine(profile: FitnessProfile) {
  const line = [profile.start];
  for (let w = profile.start; w > profile.goal && line.length < 160;) {
    w -= Math.max(.05, energy(profile, w).total * profile.pace * 7 / 7700);
    line.push(Math.max(w, profile.goal));
  }
  return line;
}

// ---------- Training ----------
export const weekNumber = (log: FitnessLog, key: string) => Math.floor(daysBetween(key, log.profile.startDate) / 7) + 1;
/** After week 12 the plan repeats from week 4, without the re-entry weeks. */
export const planWeek = (week: number) => week <= 12 ? Math.max(1, week) : 4 + ((week - 13) % 9);
export const phaseOf = (week: number) => phases.find(x => planWeek(week) >= x.from && planWeek(week) <= x.to)!;
export function sessionOn(log: FitnessLog, key: string): SessionId {
  return dayOf(log, key).s?.t ?? (key < log.profile.startDate ? "rest" : weekSchedule[dayDate(key).getDay()]);
}
export function lastLift(log: FitnessLog, id: string, before: string) {
  for (const key of Object.keys(log.days).filter(x => x < before).sort().reverse()) {
    const session = log.days[key].s, lift = session?.ex?.[id];
    if (lift && (lift.r || lift.kg)) return { ...lift, knee: session?.knee };
  }
  return null;
}
export function liftAdvice(log: FitnessLog, id: string, key: string) {
  const exercise = exercises[id], last = lastLift(log, id, key);
  if (!last) return "First time: pick a weight you could lift about 4 more times.";
  const was = `Last: ${last.kg ? last.kg + " kg × " : ""}${last.r ?? "?"}${exercise.seconds ? " s" : ""}. `;
  if (exercise.leg && last.knee && last.knee !== "ok") return was + "The knee complained, so repeat or go lighter.";
  if ((last.r ?? 0) >= exercise.reps[1]) return was + (exercise.seconds ? "Add 5 seconds." : last.kg ? `Go up to ${last.kg + exercise.step} kg.` : "Add a little weight.");
  return was + "Same weight, one more rep.";
}
export function cardioGoal(log: FitnessLog, session: SessionId, week: number) {
  const index = planWeek(week) - 1, bench = log.profile.bench;
  if (session === "bike") return { goal: bikeMinutes[index] + " minutes, easy.", tip: "Steady effort, seat high enough that the knee never bends tightly. Incline walking or the cross-trainer also count." };
  if (index === 11) return { goal: "Timed 5 km." + (bench ? ` Your benchmark is ${showPace(bench)}.` : ""), tip: "Warm up for 10 minutes and run an even pace." };
  const nearest = (pace: number) => showPace(Math.round(pace * 12) / 12);
  return { goal: runKm[index] + " km, easy.", tip: (bench ? `Aim for ${nearest(bench / 5 * 1.2)} to ${nearest(bench / 5 * 1.34)} per km, slow` : "Slow") +
    " enough to talk in full sentences. Flat, even ground, straight lines." + (bench ? ` Your 5 km pace is ${showPace(bench / 5)} per km, so this should feel too slow.` : "") };
}

// ---------- Habits ----------
export function stepGoal(log: FitnessLog, key: string) {
  const { steps } = log.profile;
  return Math.max(steps, Math.min(10000, steps + 1000 * Math.max(0, Math.floor((weekNumber(log, key) - 1) / 2))));
}
export const eaten = (day: FitnessDay) => Object.values(day.foods ?? {}).reduce((sum, food) => ({ k: sum.k + food.k, p: sum.p + food.p }), { k: 0, p: 0 });
export const activeHabits = (log: FitnessLog) => log.profile.habits.filter(habit => !habit.off);
/** True or false, or null on a day when the habit does not apply. A tick by hand wins over the log. */
export function habitState(log: FitnessLog, habit: Habit, key: string): boolean | null {
  const day = dayOf(log, key);
  if (habit.id === "move" && sessionOn(log, key) === "rest") return null;
  if (typeof day.h?.[habit.id] === "boolean") return day.h[habit.id];
  if (habit.id === "pro") return eaten(day).p >= targets(log).protein;
  if (habit.id === "steps") return (day.steps ?? 0) >= stepGoal(log, key);
  return habit.id === "move" && day.s?.done === true;
}
export function habitScore(log: FitnessLog, key: string) {
  const states = activeHabits(log).map(habit => habitState(log, habit, key)).filter(state => state !== null);
  const done = states.filter(Boolean).length;
  return { done, of: states.length, rate: states.length ? done / states.length : 0 };
}
/** Good days in a row. One miss keeps the run alive, two in a row end it. */
export function goodDayRun(log: FitnessLog) {
  let key = log.today, run = 0, missed = 0;
  if (habitScore(log, key).rate < .6) key = addDays(key, -1);
  for (let i = 0; i < 800; i++, key = addDays(key, -1)) {
    if (habitScore(log, key).rate >= .6) { run++; missed = 0; } else if (++missed > 1) break;
  }
  return run;
}
export function habitRate(log: FitnessLog, span: number) {
  let done = 0, of = 0;
  for (let i = 0; i < span; i++) { const key = addDays(log.today, -i); if (!log.days[key]) continue; const score = habitScore(log, key); done += score.done; of += score.of; }
  const full = activeHabits(log).length * span;
  return full ? done / Math.max(of, full * .8) : 0;
}

// ---------- Check-in ----------
/** What the weight trend says about calories. Never based on a single weigh-in. */
export function checkIn(log: FitnessLog): { title: string; text: string; change?: number } {
  const { today, profile } = log;
  const now = average(log, today), before = average(log, addDays(today, -7)), earlier = average(log, addDays(today, -14));
  const day = daysBetween(today, profile.startDate), target = targets(log);
  if (!now || now.count < 3 || !before || before.count < 3) return { title: "Weigh in at least 3 mornings a week",
    text: "The check-in compares one 7-day average with the one before. Single weigh-ins swing by 1 to 2 kg with salt, carbs and sleep, so they decide nothing." };
  const loss = before.value - now.value, base = `You are ${loss >= 0 ? "down" : "up"} ${oneDecimal(Math.abs(loss))} kg on last week’s average. `;
  if (day < 14) return { title: "Too early to change anything", text: base + "The first two weeks are mostly water. Keep the targets as they are." };
  if (profile.adjDate && daysBetween(today, profile.adjDate) < 14) return { title: "Give the last change time",
    text: base + `You changed calories on ${showDay(profile.adjDate, { day: "numeric", month: "short" })}. Hold for two full weeks.` };
  if (loss > now.value * .01 && day > 21) return { title: "You are losing too fast", text: base + "Over 1% a week costs muscle and energy. Eat 150 kcal more a day.", change: 150 };
  if (loss < .2 && earlier && earlier.count >= 3 && earlier.value - before.value < .2) {
    if (habitRate(log, 14) < .7) return { title: "Fix the habits before the calories",
      text: base + "The scale has been flat for two weeks, but so have the ticks: under 70% of habits done. Get that up first, and log oils, drinks and weekends." };
    if (target.kcal <= calorieFloor) return { title: "Two flat weeks: time to adjust", text: base + "Your habits are solid and calories are already at the floor, so add 2,000 steps a day instead." };
    return { title: "Two flat weeks: time to adjust", text: base + "Your habits are solid, so the target is too high. Cut 150 kcal a day.", change: -150 };
  }
  return { title: "On track, change nothing", text: base + `The plan expects about ${oneDecimal(target.weeklyLoss)} kg a week.` };
}

// ---------- Copying the log out ----------
const kneeText = { ok: "knee fine", sore: "knee sore", bad: "knee swollen or gave way" };
export const showLift = (id: string, lift: { kg?: number; r?: number }) => `${lift.kg ? lift.kg + " kg × " : ""}${lift.r ?? "?"}${exercises[id]?.seconds ? " s" : ""}`;

/** One line for each thing logged that day. */
export function describeDay(log: FitnessLog, key: string) {
  const day = log.days[key];
  if (!day) return ["nothing logged"];
  const food = eaten(day), score = habitScore(log, key), session = sessionOn(log, key), s = day.s;
  return [day.w && day.w + " kg", day.waist && `waist ${day.waist} cm`, day.steps !== undefined && whole(day.steps) + " steps",
    day.foods && Object.keys(day.foods).length > 0 && `${whole(food.k)} kcal and ${whole(food.p)} g protein`, `habits ${score.done}/${score.of}`,
    session !== "rest" && `${sessions[session].name} ${s?.done ? "done" : "not finished"}`, s?.min && `${s.min} min`, s?.km && `${s.km} km`, s?.knee && kneeText[s.knee],
    ...Object.entries(day.pain ?? {}).filter(([id]) => isArea(id)).map(([id, pain]) => pain.v ? `${areaName(id).toLowerCase()} pain ${describePain(pain)}${pain.n ? ` (“${pain.n}”)` : ""}` : `${areaName(id).toLowerCase()} pain gone`),
    ...(sessions[session].lifts ?? []).filter(id => s?.ex?.[id]?.r || s?.ex?.[id]?.kg).map(id => `${exercises[id].name} ${showLift(id, s!.ex![id])}`)].filter(part => typeof part === "string");
}
/** The last 7 days as plain text, to paste into a check-in. */
export function weekSummary(log: FitnessLog) {
  const { today } = log, target = targets(log), advice = checkIn(log), week = weekNumber(log, today);
  const averages = [0, 7, 14, 21].map(back => average(log, addDays(today, -back)));
  return [`Check in: my week in Nook, to ${showDay(today, { day: "numeric", month: "long", year: "numeric" })}`,
    week < 1 ? `Training starts ${showDay(log.profile.startDate)}.` : `Week ${week}, ${phaseOf(week).name.toLowerCase()}.`,
    `Target: ${whole(target.kcal)} kcal, ${target.protein} g protein, ${whole(stepGoal(log, today))} steps. Goal ${log.profile.goal} kg.`,
    "7-day average weight, newest first: " + averages.map(x => x ? `${oneDecimal(x.value)} kg (${x.count} weigh-ins)` : "no data").join(", ") + ".",
    `Nook says: ${advice.title}.`, "",
    ...[6, 5, 4, 3, 2, 1, 0].map(back => addDays(today, -back)).map(key => showDay(key) + ": " + describeDay(log, key).join(", "))].join("\n");
}
export function logAsCsv(log: FitnessLog) {
  const cell = (value: unknown) => '"' + String(value ?? "").replace(/"/g, '""') + '"';
  return ["date,weight_kg,waist_cm,steps,kcal,protein_g,session,habits", ...Object.keys(log.days).sort().map(key => {
    const day = log.days[key], food = eaten(day), score = habitScore(log, key);
    return [key, day.w, day.waist, day.steps, food.k || "", food.p || "", day.s?.done ? sessions[sessionOn(log, key)].name : "", `${score.done}/${score.of}`].map(cell).join(",");
  })].join("\n");
}
