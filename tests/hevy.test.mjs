import assert from "node:assert/strict";
import { test } from "node:test";
import { dumbbellExample, halveDumbbells, hevyTime, parseCsv, readHevy } from "../src/lib/hevyImport.ts";
import { showSet, strengthProfile } from "../src/lib/strengthProfile.ts";
import { addDays } from "../src/lib/fitness.ts";

// All made up. Never put anything from a real export here: this repository is public.
const header = "title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe";
const row = (exercise, { start = "5 Oct 2026, 18:30", end = "5 Oct 2026, 19:20", kind = "normal", kg = "", reps = "", km = "", seconds = "", rpe = "" } = {}) =>
  `"Push, heavy","${start}","${end}","said ""go""\nsecond line","${exercise}",,"",0,"${kind}",${kg},${reps},${km},${seconds},${rpe}`;
const file = (...rows) => [header, ...rows].join("\n");

test("quoted cells keep their commas, quotes and line breaks", () => {
  assert.deepEqual(parseCsv('\uFEFFa,b\r\n"1,5","say ""hi""\nthere"\r\n'), [["a", "b"], ["1,5", 'say "hi"\nthere']]);
  assert.deepEqual(parseCsv('a;b\n1,5;2'), [["a", "b"], ["1,5", "2"]]);
});
test("Hevy's dates are read, and impossible ones are not", () => {
  assert.equal(hevyTime("28 Mar 2025, 17:29"), "2025-03-28T17:29");
  assert.equal(hevyTime("01 Jan 2025, 07:05"), "2025-01-01T07:05");
  assert.equal(hevyTime("2025-03-28 17:29:00"), "2025-03-28T17:29");
  for (const bad of ["", "31 Feb 2025, 10:00", "5 Okt 2025, 10:00", "5 Oct 2025, 25:00"]) assert.equal(hevyTime(bad), null);
});
test("rows become workouts with their exercises and sets, oldest first", () => {
  const { workouts, skipped } = readHevy(file(
    row("Plank", { start: "7 Oct 2026, 18:30", end: "", seconds: 45 }),
    row("Bench Press (Dumbbell)", { kind: "warmup", kg: 12.5, reps: 10 }), row("Bench Press (Dumbbell)", { kg: 22.5, reps: 8, rpe: 8.5 }), row("Running", { km: 5, seconds: 1700 }),
    row("Bench Press (Dumbbell)", { kg: 22.5 }), row("Bench Press (Dumbbell)", { start: "someday", reps: 5 }), row("Bench Press (Dumbbell)", { start: "5 Oct 2027, 18:30", reps: 5 })), "2026-12-01");
  assert.equal(skipped, 3);
  assert.deepEqual(workouts, [
    { start: "2026-10-05T18:30", minutes: 50, title: "Push, heavy", exercises: [
      { name: "Bench Press (Dumbbell)", sets: [{ kind: "warmup", reps: 10, kg: 12.5 }, { reps: 8, rpe: 8.5, kg: 22.5 }] }, { name: "Running", sets: [{ seconds: 1700, km: 5 }] }] },
    { start: "2026-10-07T18:30", title: "Push, heavy", exercises: [{ name: "Plank", sets: [{ seconds: 45 }] }] }]);
});
test("pounds and miles are converted", () => {
  const csv = file(row("Squat (Barbell)", { kg: 225, reps: 5 }), row("Running", { km: 3.1, seconds: 1700 })).replace("weight_kg", "weight_lbs").replace("distance_km", "distance_miles");
  assert.deepEqual(readHevy(csv, "2026-12-01").workouts[0].exercises.map(x => x.sets[0]), [{ reps: 5, kg: 102.06 }, { seconds: 1700, km: 4.989 }]);
});
test("other files are refused with a reason", () => {
  assert.throws(() => readHevy("date,weight_kg\n5 Oct 2026,80", "2026-12-01"), /Export Workouts/);
  assert.throws(() => readHevy(header, "2026-12-01"), /no workouts/);
  assert.throws(() => readHevy(file(row("Plank", { start: "5 okt. 2026, 18:30", seconds: 30 })), "2026-12-01"), /English/);
});

const today = "2026-12-01";
const log = (profile = {}, days = {}) => ({ today, days, profile: { height: 180, start: 90, goal: 80, startDate: "2026-11-30", act: 1.4, pace: .2, steps: 7000, habits: [], foods: [], ...profile } });
/** One workout a week, oldest first, the last one on the given day. */
const weekly = (name, sets, last = today) => sets.map((set, i) => ({ start: addDays(last, -7 * (sets.length - 1 - i)) + "T18:00", exercises: [{ name, sets: [set] }] }));
const kinds = profile => profile.findings.map(x => x.kind);

test("without workouts there is no profile", () => assert.equal(strengthProfile(log(), []), null));
test("a level compares the last six weeks with the best ever, and warm-ups never count", () => {
  const sets = [{ kg: 80, reps: 8 }, ...Array.from({ length: 7 }, () => ({ kg: 60, reps: 8 }))], workouts = weekly("Bench Press (Barbell)", sets);
  workouts.at(-1).exercises[0].sets.unshift({ kind: "warmup", kg: 200, reps: 5 });
  const profile = strengthProfile(log(), workouts), [level] = profile.levels;
  assert.equal(level.id, "bench-press-barbell");
  assert.equal(level.state, "below");
  assert.deepEqual([level.recent.set.kg, level.best.set.kg, level.sessions], [60, 80, 8]);
  assert.match(profile.findings.find(x => x.kind === "below").lines[0], /60 kg × 8 lately, 80 kg × 8 in Oct 2026/);
});
test("no progress is only called out after enough sessions", () => {
  const same = count => weekly("Bench Press (Barbell)", Array.from({ length: count }, () => ({ kg: 60, reps: 8 })));
  assert.ok(kinds(strengthProfile(log(), same(14))).includes("flat"));
  assert.ok(!kinds(strengthProfile(log(), same(5))).includes("flat"));
  assert.equal(strengthProfile(log(), weekly("Bench Press (Barbell)", Array.from({ length: 14 }, (_, i) => ({ kg: 50 + i, reps: 8 })))).levels[0].state, "best");
});
test("with a knee to protect, old leg numbers are not a goal and hamstrings come first", () => {
  const legs = weekly("Squat (Barbell)", [{ kg: 100, reps: 5 }, ...Array.from({ length: 8 }, () => ({ kg: 80, reps: 5 }))]);
  assert.ok(kinds(strengthProfile(log(), legs)).includes("below"));
  const profile = strengthProfile(log({ knee: true }), legs);
  assert.ok(!kinds(profile).includes("below"));
  assert.ok(kinds(profile).includes("hamstrings"));
  assert.ok(!profile.findings.find(x => x.kind === "muscles").muscles.includes("quads"));
});
test("after a long break the numbers are not where to start", () => {
  const profile = strengthProfile(log(), weekly("Bench Press (Barbell)", [{ kg: 60, reps: 8 }, { kg: 62, reps: 8 }], "2026-10-01"));
  assert.equal(profile.findings[0].kind, "break");
  assert.match(profile.findings[0].title, /9 weeks/);
});
test("sets are counted per muscle and week, half for a helping muscle, and made-up exercises are named", () => {
  const workouts = weekly("Bench Press (Barbell)", Array.from({ length: 8 }, () => ({ kg: 60, reps: 8 })));
  workouts.at(-1).exercises.push({ name: "My own thing", sets: [{ kg: 10, reps: 10 }] });
  const profile = strengthProfile(log(), workouts), per = muscle => profile.sets.find(x => x.muscle === muscle).perWeek;
  assert.ok(Math.abs(per("chest") - 8 / (50 / 7)) < .01);
  assert.equal(per("triceps"), per("chest") / 2);
  assert.deepEqual(profile.unknown, ["My own thing"]);
});
test("bodyweight, assisted, timed and distance exercises are compared in their own way", () => {
  const level = (name, ...sets) => strengthProfile(log(), weekly(name, sets)).levels[0], shown = x => showSet(x.kind, x.best.set);
  assert.equal(shown(level("Pull Up", { reps: 8 }, { reps: 5, kg: 20 }, { reps: 6 })), "5 reps with 20 kg added");
  assert.equal(shown(level("Pull Up (Assisted)", { reps: 8, kg: 40 }, { reps: 8, kg: 25 })), "8 reps with 25 kg help");
  assert.equal(shown(level("Plank", { seconds: 45 }, { seconds: 150 })), "2:30 min");
  assert.equal(shown(level("Running", { km: 3, seconds: 1000 }, { km: 5, seconds: 1620 })), "5 km at 5:24 per km");
  assert.equal(shown(level("Bulgarian Split Squat", { reps: 8 }, { reps: 10 })), "10 reps");
});
test("lifts logged in Nook join the same exercise, unless that day was also imported", () => {
  const days = { [today]: { s: { t: "A", ex: { bench: { kg: 30, r: 10 } } } }, [addDays(today, -1)]: { s: { t: "run", km: 5, min: 27 } } };
  const old = { start: "2026-11-20T18:00", exercises: [{ name: "Bench Press (Dumbbell)", sets: [{ kg: 26, reps: 10 }] }] };
  const profile = strengthProfile(log({}, days), [old]);
  assert.equal(profile.workouts, 3);
  assert.deepEqual([profile.levels[0].id, profile.levels[0].sessions, profile.levels[0].recent.set.kg], ["bench", 2, 30]);
  assert.equal(strengthProfile(log({}, days), [old, { ...old, start: today + "T18:00" }]).levels[0].recent.set.kg, 26);
});

test("metres typed in as kilometres are put right", () => {
  const km = (...args) => readHevy(file(row("Rowing Machine", ...args)), "2026-12-01").workouts[0].exercises[0].sets[0].km;
  assert.equal(km({ km: 800, seconds: 200 }), .8);
  assert.equal(km({ km: 30, seconds: 3600 }), 30);
});
test("dumbbells logged together are halved, single weights and barbells are not", () => {
  const sets = [{ kg: 45, reps: 8 }, { reps: 8 }], both = [{ start: "2026-10-05T18:30", exercises: ["Bench Press (Dumbbell)", "Dumbbell Row", "Bench Press (Barbell)"].map(name => ({ name, sets })) }];
  assert.deepEqual(halveDumbbells(both)[0].exercises.map(x => x.sets[0].kg), [22.5, 45, 45]);
  assert.deepEqual(dumbbellExample(both), { name: "Bench Press (Dumbbell)", kg: 45 });
});
test("training seldom is named before anything else, and another gym's machine is not lost strength", () => {
  const seldom = Array.from({ length: 10 }, (_, i) => ({ start: addDays(today, -14 * (9 - i)) + "T18:00", exercises: [{ name: "Chest Fly (Machine)", sets: [{ kg: i < 6 ? 100 : 40, reps: 10 }] }] }));
  const profile = strengthProfile(log(), seldom);
  assert.deepEqual(kinds(profile), ["rhythm", "muscles"]);
  assert.match(profile.findings[0].title, /4 times in your last 8 weeks/);
  assert.ok(!profile.findings[1].muscles.includes("chest"));
});
