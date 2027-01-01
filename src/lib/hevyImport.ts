import type { Workout, WorkoutSet } from "@/types/workouts";
import { exerciseByName } from "./exerciseCatalogue.ts";

/** Rows of a CSV file. Quoted cells may hold commas, quotes and line breaks. */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, ""), firstLine = source.split(/\r?\n/, 1)[0];
  // A spreadsheet with a decimal comma saves the same file with semicolons.
  const separator = firstLine.split(";").length > firstLine.split(",").length ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (source[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === separator) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows.filter(cells => cells.some(value => value.trim()));
}

const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** "28 Mar 2025, 17:29", as Hevy writes it, or "2025-03-28 17:29:00". Returns "2025-03-28T17:29". */
export function hevyTime(text: string) {
  const named = /^(\d{1,2}) ([a-z]{3})[a-z]*\.? (\d{4}),? (\d{1,2}):(\d{2})$/i.exec(text.trim()), iso = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(text.trim());
  const parts = named ? [+named[3], months.indexOf(named[2].toLowerCase()) + 1, +named[1], +named[4], +named[5]] : iso ? iso.slice(1, 6).map(Number) : null;
  if (!parts) return null;
  const [year, month, day, hour, minute] = parts, date = new Date(Date.UTC(year, month - 1, day, hour, minute));
  // 31 Feb or 25:00 would roll over to another moment.
  const real = date.getUTCMonth() === month - 1 && date.getUTCDate() === day && date.getUTCHours() === hour && date.getUTCMinutes() === minute;
  return real ? date.toISOString().slice(0, 16) : null;
}

/** Undefined when empty or impossible. The server (WorkoutRules.cs) has the same limits. */
function amount(text: string | undefined, max: number, factor = 1, digits = 2) {
  const n = Number((text ?? "").trim().replace(",", ".")) * factor;
  return text?.trim() && n >= 0 && n <= max ? Number(n.toFixed(digits)) : undefined;
}
const kinds: Record<string, WorkoutSet["kind"]> = { warmup: "warmup", dropset: "drop", drop_set: "drop", failure: "failure" };

/** Reads the file from Hevy's Export Workouts: one row per set. Skipped counts the rows it could not use. */
export function readHevy(csv: string, today: string): { workouts: Workout[]; skipped: number } {
  const [header = [], ...rows] = parseCsv(csv), names = header.map(name => name.trim().toLowerCase());
  const column = (...options: string[]) => names.findIndex(name => options.includes(name));
  const at = { start: column("start_time"), end: column("end_time"), title: column("title"), exercise: column("exercise_title"), kind: column("set_type"), reps: column("reps"),
    kg: column("weight_kg"), lbs: column("weight_lbs", "weight_lb"), km: column("distance_km"), miles: column("distance_miles"), seconds: column("duration_seconds"), rpe: column("rpe") };
  if (at.start < 0 || at.exercise < 0 || at.reps < 0) throw new Error("That isn't a Hevy workout file. In Hevy, choose Export Workouts, not Export Measurements.");

  const found = new Map<string, Workout>();
  let skipped = 0;
  for (const row of rows) {
    const start = hevyTime(row[at.start] ?? ""), name = (row[at.exercise] ?? "").trim().slice(0, 120);
    const set = Object.fromEntries(Object.entries({
      kind: kinds[(row[at.kind] ?? "").trim().toLowerCase()], reps: amount(row[at.reps], 10_000, 1, 0), seconds: amount(row[at.seconds], 86_400, 1, 0), rpe: amount(row[at.rpe], 10),
      kg: at.kg >= 0 ? amount(row[at.kg], 1000) : amount(row[at.lbs], 1000, .45359237), km: at.km >= 0 ? amount(row[at.km], 1000, 1, 3) : amount(row[at.miles], 1000, 1.609344, 3),
    }).filter(([, value]) => value !== undefined)) as WorkoutSet;
    // Some machines show metres, which then end up in the kilometres column. Nobody moves at over 100 km/h.
    if (set.km && set.seconds && set.km / set.seconds > 100 / 3600) set.km = Number((set.km / 1000).toFixed(3));
    if (!start || start < "2000" || start.slice(0, 10) > today || !name || !(set.reps || set.seconds || set.km)) { skipped++; continue; }
    let workout = found.get(start);
    if (!workout) {
      const end = hevyTime(row[at.end] ?? ""), minutes = end ? (Date.parse(end + "Z") - Date.parse(start + "Z")) / 60_000 : -1, title = (row[at.title] ?? "").trim().slice(0, 120);
      found.set(start, workout = { start, ...(minutes >= 0 && minutes <= 1440 ? { minutes } : {}), ...(title ? { title } : {}), exercises: [] });
    }
    const exercise = workout.exercises.find(x => x.name === name);
    if (!exercise) { if (workout.exercises.length < 60) workout.exercises.push({ name, sets: [set] }); else skipped++; }
    else if (exercise.sets.length < 100) exercise.sets.push(set); else skipped++;
  }
  if (!found.size) throw new Error(rows.length ? "No workouts could be read from that file. Set Hevy to English, export again, and choose the new file without opening it in a spreadsheet first." : "That file has no workouts in it.");
  return { workouts: [...found.values()].sort((a, b) => a.start.localeCompare(b.start)), skipped };
}

/** Nook counts one dumbbell. This is for someone who typed in the weight of both together. */
export const halveDumbbells = (workouts: Workout[]): Workout[] => workouts.map(workout => ({ ...workout, exercises: workout.exercises.map(exercise => exerciseByName(exercise.name)?.pair
  ? { ...exercise, sets: exercise.sets.map(set => set.kg ? { ...set, kg: Number((set.kg / 2).toFixed(2)) } : set) } : exercise) }));
/** The heaviest recent set with two dumbbells, to show what the choice means. */
export function dumbbellExample(workouts: Workout[]) {
  for (const { exercises } of [...workouts].reverse()) for (const { name, sets } of exercises) {
    const kg = exerciseByName(name)?.pair ? Math.max(...sets.map(set => set.kg ?? 0)) : 0;
    if (kg) return { name, kg };
  }
  return null;
}
