import test from "node:test";
import assert from "node:assert/strict";
import { markFor, middle, spotAt, spots } from "../src/lib/bodyMap.ts";
import { activePains, areaIds, areaName, areas, painAdvice, painForSession, signsOf } from "../src/lib/pain.ts";
import { addDays, completeProfile, weekSummary } from "../src/lib/fitness.ts";
import { exercises } from "../src/lib/fitnessPlan.ts";

// Made-up entries.
const day = "2027-02-10", profile = completeProfile({ height: 180, start: 95, goal: 85, startDate: "2027-01-04" });
const log = (entries, today = day) => ({ profile, today, days: Object.fromEntries(Object.entries(entries).map(([date, pain]) => [date, { pain }])) });
const advise = (id, pain, earlier = {}) => { const entry = log({ ...earlier, [day]: { [id]: pain } }); return painAdvice(activePains(entry, day).find(x => x.id === id), day); };

test("a tap finds the area under it, beside it, and nothing far from the body", () => {
  for (const view of ["front", "back"]) for (const spot of spots[view]) assert.equal(spotAt(view, ...middle(spot)).id, spot.id, `${view} ${spot.id}`);
  assert.equal(spotAt("front", 183, 207).id, "wrist-l");
  assert.equal(spotAt("front", 20, 380), null);
});
test("left and right swap when the body turns round", () => {
  assert.equal(spotAt("front", 117, 306).id, "knee-l");
  assert.equal(spotAt("back", 117, 306).id, "knee-r");
  assert.equal(areaName("knee-l"), "Left knee");
  assert.equal(markFor("calf-l").back, true);
});
test("every area has warning signs, a source and exercises that exist", () => {
  for (const id of areaIds) assert.ok(signsOf(id).some(sign => sign.level === "now" || sign.level === "today"), id);
  for (const [id, area] of Object.entries(areas)) {
    assert.ok(areaIds.some(x => x.split("-")[0] === id), id);
    assert.match(area.source.url, /^https:\/\/www\.nhs\.uk\//);
    assert.equal(new Set(area.signs.map(sign => sign.id)).size, area.signs.length, id);
    for (const part of area.loads) assert.ok(part === "run" || part === "bike" || exercises[part], part);
  }
});
test("any emergency sign wins over a low score, in every area", () => {
  for (const id of areaIds) for (const sign of signsOf(id)) assert.equal(painAdvice(activePains(log({ [day]: { [id]: { v: 1, w: [sign.id] } } }), day)[0], day).level, areas[id.split("-")[0]].least === "see" && sign.level === "ok" ? "see" : sign.level, `${id} ${sign.id}`);
  assert.match(advise("chest", { v: 1, w: ["heart"] }).title, /112/);
});
test("the score sorts the rest: carry on, ease off, ask today", () => {
  assert.deepEqual([1, 3, 4, 6, 7, 10].map(v => advise("elbow-l", { v }).level), ["ok", "ok", "ease", "ease", "today", "today"]);
  assert.equal(advise("chest", { v: 1 }).level, "see");
  assert.equal(advise("shoulder-r", { v: 2, o: "injury" }).level, "today");
  assert.equal(advise("neck", { v: 2, t: "tingle" }).level, "see");
});
test("pain that lasts or climbs needs a check", () => {
  assert.equal(advise("shoulder-l", { v: 2 }, { [addDays(day, -13)]: { "shoulder-l": { v: 2 } } }).level, "ok");
  assert.equal(advise("shoulder-l", { v: 2 }, { [addDays(day, -14)]: { "shoulder-l": { v: 2 } } }).level, "see");
  assert.equal(advise("elbow-l", { v: 4 }, { [addDays(day, -2)]: { "elbow-l": { v: 2 } } }).level, "see");
});
test("a knee that gave way still needs its check after it feels better", () => {
  const gave = { [addDays(day, -2)]: { "knee-l": { v: 6, w: ["gave"] } } };
  const better = advise("knee-l", { v: 1 }, gave);
  assert.equal(better.level, "see");
  assert.match(better.training, /Leave out .*running/);
  assert.equal(advise("knee-l", { v: 1, c: true }, gave).level, "ok");
  // A new sign after the check counts again.
  assert.equal(advise("knee-l", { v: 1, w: ["gave"], c: true }, gave).level, "today");
});
test("an area stays until it is marked as gone, and coming back starts a new count", () => {
  const entries = { "2027-01-10": { "calf-r": { v: 3 } }, "2027-01-12": { "calf-r": { v: 0 } }, "2027-02-09": { "calf-r": { v: 2 }, "old area": { v: 5 } } };
  assert.equal(activePains(log(entries), "2027-01-11")[0].pain.v, 3);
  assert.deepEqual(activePains(log(entries), "2027-01-20"), []);
  assert.deepEqual(activePains(log(entries), day).map(x => [x.id, x.since]), [["calf-r", "2027-02-09"]]);
});
test("a session only shows pain that its exercises load, unless it is urgent", () => {
  const sore = log({ [day]: { "elbow-l": { v: 5 }, "calf-l": { v: 2 } } });
  assert.deepEqual(painForSession(sore, day, ["run"]).map(x => x.active.id), ["calf-l"]);
  assert.deepEqual(painForSession(sore, day, ["bench", "calf"]).map(x => [x.active.id, x.hits]), [["elbow-l", ["bench"]], ["calf-l", ["calf"]]]);
  assert.equal(painForSession(log({ [day]: { "elbow-l": { v: 8 } } }), day, ["run"]).length, 1);
});
test("sore arms flag the arm exercises", () => {
  for (const id of ["upperarm-l", "elbow-l", "forearm-l", "wrist-l"]) for (const part of ["triceps-pushdown", "hammer-curl-dumbbell"]) assert.ok(areas[id.split("-")[0]].loads.includes(part), id);
  assert.match(advise("elbow-l", { v: 5 }).training, /triceps pushdown/);
});
test("the copied week includes pain", () => {
  const text = weekSummary(log({ [day]: { "knee-l": { v: 4, t: "ache", n: "Stairs" }, neck: { v: 0 } } }));
  assert.match(text, /left knee pain 4 out of 10, dull ache \(“Stairs”\), neck pain gone/);
});
