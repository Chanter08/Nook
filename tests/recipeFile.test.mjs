import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { parseRecipeFile } from "../src/lib/recipeFile.ts";

const folder = new URL("../recipes/imports/", import.meta.url);
test("every recipe file in the repository can be imported", () => {
  for (const file of readdirSync(folder)) {
    const recipe = parseRecipeFile(readFileSync(new URL(file, folder), "utf8"));
    assert.ok(recipe.name && recipe.ingredients.length && recipe.steps.length, file);
  }
});
test("missing or wrong values become blank, not broken numbers", () => {
  const recipe = parseRecipeFile(JSON.stringify({ name: " Rice ", servings: "two", calories: -1, ingredients: [{ name: "Rice", quantity: "lots" }, { quantity: 3 }], steps: ["Boil", { instruction: "Rest" }] }));
  assert.deepEqual([recipe.name, recipe.servings, recipe.calories, recipe.ingredients.length, recipe.ingredients[0].quantity], ["Rice", null, null, 1, null]);
  assert.deepEqual(recipe.steps, [{ instruction: "Boil" }, { instruction: "Rest" }]);
});
test("unusable files explain why", () => {
  assert.throws(() => parseRecipeFile("nope"), /not valid JSON/);
  for (const bad of ["null", "[]", '{"name":"x"}']) assert.throws(() => parseRecipeFile(bad), /needs a name/);
});
