import assert from "node:assert/strict";
import { test } from "node:test";
import { exerciseById, exerciseByName, exerciseCatalogue } from "../src/lib/exerciseCatalogue.ts";
import { exercises } from "../src/lib/fitnessPlan.ts";

test("every id and every name belongs to one exercise", () => {
  const plain = name => name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const ids = exerciseCatalogue.map(x => x.id), names = exerciseCatalogue.flatMap(x => [x.name, ...x.also ?? []].map(plain));
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
  assert.deepEqual(names.filter((name, i) => names.indexOf(name) !== i), []);
  for (const id of ids) assert.match(id, /^[a-z0-9-]{1,40}$/);
});
test("every lift in Nook's plan is in the list, under its own name too", () => {
  for (const [id, lift] of Object.entries(exercises)) { assert.ok(exerciseById(id), id); assert.equal(exerciseByName(lift.name)?.id, id); }
});
test("names match whatever the capitals and punctuation, and made-up exercises match nothing", () => {
  assert.equal(exerciseByName("bench press - dumbbell")?.id, "bench");
  assert.equal(exerciseByName("Uncle Bob's special"), undefined);
});
