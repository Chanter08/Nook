import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { exerciseById, exerciseCatalogue } from "../src/lib/exerciseCatalogue.ts";
import { exercises } from "../src/lib/fitnessPlan.ts";
import { drawingId, exerciseGuides, findGuides, guideName, videoSearch } from "../src/lib/exerciseGuides.ts";

const drawings = readdirSync(new URL("../src/assets/exercises", import.meta.url)).map(file => file.replace(".webp", ""));
const ids = query => findGuides(query).flatMap(group => group.ids);

test("every lift in the plan and every strength exercise in the list has a guide", () => {
  for (const id of Object.keys(exercises)) assert.ok(exerciseGuides[id], id);
  for (const { id, main } of exerciseCatalogue) if (main.length) assert.ok(exerciseGuides[id], id);
});
test("every guide belongs to a listed exercise and is complete", () => {
  for (const [id, guide] of Object.entries(exerciseGuides)) {
    assert.ok(exerciseById(id), id);
    assert.ok(guide.setup && guide.feel && guide.steps.length >= 2 && guide.avoid.length, id);
  }
});
test("an exercise to skip for the knee points to one that is not skipped", () => {
  for (const [id, { knee }] of Object.entries(exerciseGuides)) {
    if (knee?.skip) assert.ok(knee.instead, id);
    if (knee?.instead) assert.ok(exerciseGuides[knee.instead] && !exerciseGuides[knee.instead].knee?.skip, id);
  }
  for (const id of ["leg-extension", "lunge", "kettlebell-swing"]) assert.equal(exerciseGuides[id].knee.skip, true, id);
});
test("plan lifts all have a drawing, borrowed drawings exist and say so, and all files are used and credited", () => {
  for (const id of Object.keys(exercises)) assert.ok(drawings.includes(drawingId(id)), id);
  for (const [id, guide] of Object.entries(exerciseGuides)) if (guide.art) assert.ok(drawings.includes(guide.art) && guide.drawing, id);
  const credits = readFileSync(new URL("../docs/exercise-drawing-credits.md", import.meta.url), "utf8");
  for (const id of drawings) { assert.ok(exerciseGuides[id], id); assert.ok(credits.includes(`\`${id}\``), id); }
});
test("search matches names, other names and muscles, in any order", () => {
  assert.ok(ids("dumbbell press").includes("bench"));
  assert.ok(ids("press dumbbell").includes("bench"));
  assert.ok(ids("pec deck").includes("chest-fly-machine"));
  assert.ok(ids("HAMSTRING curl").includes("curl"));
  assert.ok(ids("calves").includes("calf"));
  assert.deepEqual(ids("zzz"), []);
  assert.equal(ids("").length, Object.keys(exerciseGuides).length);
});
test("the guide keeps the plan's wording and the video search uses the common name", () => {
  assert.equal(guideName("press"), "Leg press");
  assert.equal(videoSearch("bench"), "https://www.youtube.com/results?search_query=how%20to%20Bench%20Press%20Dumbbell");
});
