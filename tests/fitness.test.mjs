import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as fitness from "../src/lib/fitness.ts";
import * as offline from "../src/lib/offlineFitness.ts";
import { readPlatesOff } from "../src/lib/fitnessImport.ts";
const { addDays, average, checkIn, completeProfile, goalProblem, habitState, liftAdvice, parseMinutes, parseNumber, planWeek, sessionOn, targets, weekSummary } = fitness;

// Made-up numbers.
const profile = completeProfile({ height: 180, start: 95, goal: 85, startDate: "2027-01-04" });
const log = (days = {}, today = "2027-02-10", extra = {}) => ({ profile: { ...profile, ...extra }, days, today });
const weights = (today, list) => Object.fromEntries(list.map((w, i) => [addDays(today, -i), { w }]));

test("days are local calendar days, across month ends and clock changes", () => {
  assert.equal(addDays("2027-02-28", 1), "2027-03-01");
  assert.equal(addDays("2027-03-28", 1), "2027-03-29");
  assert.equal(fitness.daysBetween("2027-04-01", "2027-03-01"), 31);
  assert.equal(fitness.mondayOf("2027-01-03"), "2026-12-28");
});
test("numbers accept a decimal comma and times accept minutes and seconds", () => {
  assert.equal(parseNumber("90,5"), 90.5);
  assert.equal(parseNumber(""), undefined);
  assert.equal(parseNumber("9x"), undefined);
  assert.equal(parseMinutes("31:30"), 31.5);
});
test("calories follow every 2.5 kg, not each weigh-in, and never go below the floor", () => {
  const before = targets(log()).kcal;
  assert.equal(targets(log({ "2027-02-10": { w: 93 } })).kcal, before);
  assert.ok(targets(log({ "2027-02-10": { w: 88 } })).kcal < before);
  assert.equal(targets(log({}, undefined, { adj: -1500 })).kcal, 1500);
  assert.match(goalProblem(180, 95, 55), /healthy weight/);
  assert.match(goalProblem(180, 80, 85), /below the start/);
});
test("the plan starts on its first Monday and repeats without the re-entry weeks", () => {
  assert.equal(sessionOn(log(), "2026-12-28"), "rest");
  assert.equal(sessionOn(log(), "2027-01-04"), "A");
  assert.equal(sessionOn(log({ "2027-01-05": { s: { t: "B" } } }), "2027-01-05"), "B");
  assert.deepEqual([1, 12, 13, 21, 22].map(planWeek), [1, 12, 4, 12, 4]);
});
test("a habit ticked by hand wins over the log, and rest days do not count", () => {
  const move = { id: "move", n: "Planned session" }, steps = { id: "steps", n: "Steps" };
  assert.equal(habitState(log(), move, "2027-01-05"), null);
  assert.equal(habitState(log({ "2027-01-04": { s: { done: true } } }), move, "2027-01-04"), true);
  assert.equal(habitState(log({ "2027-01-04": { steps: 20000, h: { steps: false } } }), steps, "2027-01-04"), false);
});
test("lifts go up at the top of the range, unless the knee complained", () => {
  const press = (knee, r) => log({ "2027-01-04": { s: { knee, ex: { press: { kg: 50, r } } } } });
  assert.match(liftAdvice(press("ok", 12), "press", "2027-01-11"), /Go up to 55 kg/);
  assert.match(liftAdvice(press("ok", 10), "press", "2027-01-11"), /one more rep/);
  assert.match(liftAdvice(press("sore", 12), "press", "2027-01-11"), /repeat or go lighter/);
  assert.match(liftAdvice(press("ok", 12), "press", "2027-01-04"), /First time/);
});
test("the check-in needs a trend, and only cuts after two flat weeks with good habits", () => {
  const today = "2027-02-10";
  assert.match(checkIn(log(weights(today, [90]), today)).title, /at least 3/);
  const flat = weights(today, Array(21).fill(92));
  assert.match(checkIn(log(flat, today)).title, /Fix the habits/);
  const steady = Object.fromEntries(Object.entries(flat).map(([key, day]) => [key, { ...day, h: { pro: true, cal: true, steps: true, move: true, sleep: true } }]));
  assert.equal(checkIn(log(steady, today)).change, -150);
  assert.match(checkIn(log(steady, today, { adjDate: "2027-02-01" })).title, /last change time/);
  assert.match(checkIn(log(weights(today, [...Array(7).fill(90), ...Array(7).fill(90.6)]), today)).title, /On track/);
  assert.equal(checkIn(log(weights(today, [...Array(7).fill(90), ...Array(7).fill(92)]), today)).change, 150);
  assert.match(checkIn(log(steady, "2027-01-10")).title, /at least 3|Too early/);
  assert.equal(average(log(flat, today), today).count, 7);
});
test("the copied week lists every day with its food, session and lifts", () => {
  const text = weekSummary(log({ "2027-02-08": { w: 91, foods: { a: { n: "Eggs", k: 230, p: 19 } }, s: { t: "A", done: true, knee: "ok", ex: { press: { kg: 50, r: 11 } } } } }));
  assert.match(text, /Mon,? 8 Feb: 91 kg, 230 kcal and 19 g protein, habits \d\/5, Gym A done, knee fine, Leg press 50 kg × 11/);
  assert.equal(text.split("\n").length, 13);
});

test("a Plates off log is read, cleaned, and the same when read twice", () => {
  const source = JSON.stringify({ profile: { height: 180, start: 95, goal: 85, age: null, sex: "", startDate: "2027-01-04", startSet: true, habits: [{ id: "pro", n: "Protein hit" }] },
    days: { "2027-01-04": { date: "2027-01-04", w: 95, waist: 9000, h: { pro: true }, foods: [{ n: "Eggs", k: 230, p: 19 }, { n: "", k: 1, p: 1 }], s: { t: "A", knee: null, ex: { press: { kg: 40, r: 10, ok: true }, "bad id": { kg: 1 } } } },
      "2027-09-09": { w: 90 }, nonsense: { w: 90 } } });
  const found = readPlatesOff(source, "2027-01-05");
  assert.deepEqual(found, readPlatesOff(source, "2027-01-05"));
  assert.deepEqual(Object.keys(found), ["profile", "2027-01-04"]);
  assert.deepEqual(found["2027-01-04"], { w: 95, "h.pro": true, "s.t": "A", "s.ex.press.kg": 40, "s.ex.press.r": 10, "s.ex.press.ok": true, "foods.p0": { n: "Eggs", k: 230, p: 19 } });
  assert.equal("age" in found.profile || "startSet" in found.profile, false);
  assert.throws(() => readPlatesOff("hello", "2027-01-05"), /isn't a Plates off log/);
  assert.throws(() => readPlatesOff("{}", "2027-01-05"), /nothing to bring in/);
});

test("field changes never touch the saved copy and clearing leaves the rest alone", () => {
  const doc = { w: 90, s: { ex: { press: { kg: 50 } } } };
  const next = offline.applyChanges(doc, { w: null, "s.ex.press.r": 10, "foods.x": null });
  assert.deepEqual(next, { s: { ex: { press: { kg: 50, r: 10 } } } });
  assert.equal(doc.w, 90);
});

class ApiError extends Error { constructor(message, status) { super(message); this.status = status; } }
/** Runs the real hook with a pretend server and browser storage. */
function device({ get, patch, storage = new Map() }) {
  const window = new EventTarget();
  window.setInterval = () => 1; window.clearInterval = () => {};
  const document = { hidden: false, addEventListener() {}, removeEventListener() {} };
  const keep = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => { storage.set(key, value); }, removeItem: key => { storage.delete(key); } };
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: keep });
  const module = { exports: {} };
  const source = ts.transpileModule(readFileSync(new URL("../src/hooks/useFitness.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const require = id => ({
    react: { useMemo: make => make(), useSyncExternalStore: (subscribe, view) => { if (!device.stop) device.stop = subscribe(() => {}); return view(); } },
    "@/api/client": { ApiError }, "@/api/fitness": { getFitness: get, changeFitness: patch }, "@/lib/fitness": fitness, "@/lib/offlineFitness": offline,
    "@/lib/shoppingDeadline": { shoppingDeadline: run => run(new AbortController().signal) },
  })[id];
  device.stop = null;
  vm.runInNewContext(source, { module, exports: module.exports, require, window, document, Date, Math, Object, Promise, Error });
  return { now: () => module.exports.useFitness(), storage, window };
}
const settle = () => new Promise(resolve => setTimeout(resolve, 15));
const server = (days = {}, user = "alex") => {
  const state = { days, sent: [], user };
  return { state, get: async () => ({ user: state.user, profile: { height: 180, start: 95, goal: 85, startDate: "2027-01-04" }, days: structuredClone(state.days) }),
    patch: async (who, doc, set) => { state.sent.push([who, doc, set]); return state.days[doc] = offline.applyChanges(state.days[doc] ?? {}, set); } };
};

test("a set logged without signal shows at once, survives closing the app and is sent later", async () => {
  const nook = server({ "2027-01-04": { w: 95 } });
  let online = true;
  const guard = run => (...args) => online ? run(...args) : Promise.reject(new TypeError("no signal"));
  const first = device({ get: guard(nook.get), patch: guard(nook.patch) });
  first.now(); await settle();
  assert.equal(first.now().status, "ready");
  online = false;
  first.now().change("2027-01-04", { "s.ex.press.kg": 50 });
  first.now().change("2027-01-04", { "s.ex.press.kg": 55 });
  await settle();
  assert.equal(first.now().days["2027-01-04"].s.ex.press.kg, 55);
  assert.deepEqual([first.now().offline, first.now().pendingCount, nook.state.sent.length], [true, 1, 0]);

  const reopened = device({ get: guard(nook.get), patch: guard(nook.patch), storage: first.storage });
  reopened.now(); await settle();
  assert.equal(reopened.now().status, "ready");
  assert.equal(reopened.now().days["2027-01-04"].s.ex.press.kg, 55);
  // Another device saved something in the meantime. Both stay.
  nook.state.days["2027-01-04"].steps = 8000;
  online = true;
  await reopened.now().refresh(); await settle();
  assert.deepEqual(nook.state.days["2027-01-04"], { w: 95, steps: 8000, s: { ex: { press: { kg: 55 } } } });
  assert.deepEqual([reopened.now().offline, reopened.now().pendingCount], [false, 0]);
});
test("a value changed again while it is being sent is sent again", async () => {
  const nook = server(); let release;
  const phone = device({ get: nook.get, patch: async (...args) => { if (!release) await new Promise(resolve => { release = resolve; }); return nook.patch(...args); } });
  phone.now(); await settle();
  phone.now().change("2027-01-04", { w: 94 }); await settle();
  phone.now().change("2027-01-04", { w: 93 }); release(); await settle();
  assert.equal(nook.state.days["2027-01-04"].w, 93);
  assert.equal(phone.now().pendingCount, 0);
});
test("one refused change does not block the others", async () => {
  const nook = server();
  const phone = device({ get: nook.get, patch: async (user, doc, set) => { if (set.w === 1) throw new ApiError("That value can't be saved.", 400); return nook.patch(user, doc, set); } });
  phone.now(); await settle();
  phone.now().changeMany({ "2027-01-04": { w: 1 }, "2027-01-05": { w: 94 } }); await settle();
  assert.equal(nook.state.days["2027-01-05"].w, 94);
  assert.equal(phone.now().pendingCount, 0);
  assert.match(phone.now().error, /refused/);
});
test("the next person on the same device never sees or receives the previous log", async () => {
  const nook = server({ "2027-01-04": { w: 95 } }); let online = true;
  const guard = run => (...args) => online ? run(...args) : Promise.reject(new TypeError("no signal"));
  const phone = device({ get: guard(nook.get), patch: guard(nook.patch) });
  phone.now(); await settle();
  online = false; phone.now().change("2027-01-04", { w: 94 }); await settle();
  globalThis.window = phone.window; offline.forgetFitness(); delete globalThis.window;
  assert.equal(Object.keys(phone.now().days).length, 0);
  assert.equal([...phone.storage.values()].some(value => value.includes('"w":95')), false);

  online = true; nook.state.user = "sam"; nook.state.days = {};
  const sam = device({ get: nook.get, patch: nook.patch, storage: phone.storage });
  sam.now(); await settle();
  assert.equal(Object.keys(sam.now().days).length, 0);
  assert.equal(nook.state.sent.length, 0);
  // The unsent weigh-in goes out when its owner is back.
  nook.state.user = "alex"; await sam.now().refresh(); await settle();
  assert.deepEqual(nook.state.sent.map(([who, doc]) => [who, doc]), [["alex", "2027-01-04"]]);
});
test("without a personal login there is no log", async () => {
  const phone = device({ get: async () => { throw new ApiError("Fitness needs your own login.", 403); }, patch: async () => {} });
  phone.now(); await settle();
  assert.equal(phone.now().status, "needsLogin");
});
