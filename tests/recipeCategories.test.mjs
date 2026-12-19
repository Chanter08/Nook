import test from "node:test";
import assert from "node:assert/strict";
import { filterRecipes, getRecipeCategoryOptions, getRecipeFilterQuery } from "../src/lib/recipeFilters.ts";

const recipes = [
  { id: 1, name: "Cheese tartlets", description: "Christmas starter", mealTypes: ["Appetiser", "Snack"], cuisines: ["French"] },
  { id: 2, name: "Steak", description: null, mealTypes: ["Dinner", "Lunch"], cuisines: ["British"] },
  { id: 3, name: "Cookies", description: null, mealTypes: ["Dessert", "Dessert"], cuisines: ["French"] },
  { id: 4, name: "Uncategorised", description: null, mealTypes: [], cuisines: [] },
  { id: 5, name: "Prawn rolls", description: null, mealTypes: ["Appetiser"], cuisines: ["British"] },
  { id: 6, name: "Pickles", description: null, mealTypes: ["Custom"], cuisines: [] },
];
const base = { searchTerm: "", mealType: "All", cuisine: "All" };
const count = options => Object.fromEntries(options.map(({value,count}) => [value,count]));

test("category tabs use actual recipe tags and count multi-tag recipes once per category", () => {
  const values = getRecipeCategoryOptions(recipes, base);
  assert.equal(values[0].value, "All");
  assert.deepEqual(count(values), { All: 6, Lunch: 1, Dinner: 1, Appetiser: 2, Snack: 1, Dessert: 1, Custom: 1 });
  assert.equal(values.at(-1).value, "Custom");
});

test("category counts respect search and cuisine without collapsing other tabs", () => {
  const filters = { ...base, searchTerm: "cheese", cuisine: "French", mealType: "Dinner" };
  const counts = count(getRecipeCategoryOptions(recipes, filters));
  assert.equal(counts.All, 1);
  assert.equal(counts.Appetiser, 1);
  assert.equal(counts.Snack, 1);
  assert.equal(counts.Dinner, 0);
  assert.equal(filterRecipes(recipes, filters).length, 0);
  assert.deepEqual(filterRecipes(recipes, { ...filters, mealType: "Appetiser" }).map(r => r.id), [1]);
});

test("zero counts remain visible and an outdated URL selection can be cleared", () => {
  const options = getRecipeCategoryOptions(recipes, { ...base, searchTerm: "no matches", mealType: "Old category" });
  assert.equal(options.find(c => c.value === "Old category").count, 0);
  assert.ok(options.every(c => c.count === 0));
  assert.equal(getRecipeFilterQuery(base), "");
});

test("existing meal detail deep links preserve category, search, and cuisine", () => {
  const query = getRecipeFilterQuery({ searchTerm: "prawn", mealType: "Appetiser", cuisine: "British" });
  const params = new URLSearchParams(query);
  assert.equal(params.get("mealType"), "Appetiser");
  assert.equal(params.get("q"), "prawn");
  assert.equal(params.get("cuisine"), "British");
});
