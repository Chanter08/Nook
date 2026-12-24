process.env.TZ = "Europe/Malta";
import test from "node:test";
import assert from "node:assert/strict";
import { dueStatus, getTodayItems } from "../src/lib/todayItems.ts";
import { describePlannedDays, getNextMeals, plannedMealUrl } from "../src/lib/homeDashboard.ts";

const today = "2026-12-23";
const euro = value => "€" + value;
const none = { chores: [], expenses: [], maintenance: [], pantry: [] };
const list = records => getTodayItems({ ...none, ...records }, today, euro);

test("lateness is said in days", () => {
  assert.deepEqual(["2026-12-23", "2026-12-22", "2026-12-17", "2026-12-24", "2026-12-28", "2027-01-02"].map(day => dueStatus(day, today)),
    ["Today", "1 day late", "6 days late", "Tomorrow", "28 Dec", "2 Jan 2027"]);
});
test("today holds what is due or late; the rest of the week comes after", () => {
  const { now, soon } = list({
    chores: [{ id: 1, title: "Bins", dueDate: "2026-12-22", assignedTo: "Alex" }, { id: 2, title: "Vacuum", dueDate: "2026-12-30" },
      { id: 3, title: "Later", dueDate: "2026-12-31" }, { id: 4, title: "Finished", dueDate: "2026-12-22", isCompleted: true }, { id: 5, title: "Someday", dueDate: null }],
    expenses: [{ id: 1, description: "Internet", amount: 35, dueDate: "2026-12-17", paidDate: null }, { id: 2, description: "Paid", amount: 1, dueDate: "2026-12-17", paidDate: "2026-12-18" }],
    maintenance: [{ id: 1, title: "Service", asset: "AC", dueDate: today, warrantyUntil: "2027-01-10" }],
  });
  assert.deepEqual(now.map(item => item.key), ["e1", "c1", "m1"]);
  assert.deepEqual(now.map(item => item.late), [true, true, false]);
  assert.deepEqual(soon.map(item => item.key), ["c2", "w1"]);
});
test("a warranty ending today is not something to do", () => {
  assert.equal(list({ maintenance: [{ id: 1, title: "x", asset: "AC", dueDate: null, warrantyUntil: today }] }).now.length, 0);
});
test("food says expired, use today or use by, and empty items stay quiet", () => {
  const food = (id, expiryDate, extra = {}) => ({ id, name: "Food", expiryDate, quantity: 500, unit: "g", storageLocation: "Fridge", ...extra });
  const { now, soon } = list({ pantry: [food(1, "2026-12-21"), food(2, today), food(3, "2026-12-25", { quantity: null }), food(4, "2026-12-21", { quantity: 0 }), food(5, null, { isLowStock: true })] });
  assert.deepEqual(now.map(item => [item.id, item.status]), [[1, "Expired"], [2, "Use today"]]);
  assert.deepEqual(soon.map(item => [item.id, item.status, item.detail]), [[3, "Use by 25 Dec", "Fridge"], [5, "Running low", "Fridge"]]);
});

const meal = (id, date, mealType, extra = {}) => ({ id, date, mealType, recipe: { id: id + 100, name: "R" + id, imageUrl: null }, ...extra });
test("dinner stays next while it is being cooked, until it is marked as cooked", () => {
  const meals = [meal(1, today, "Dinner"), meal(2, today, "Dinner"), meal(3, "2026-12-24", "Lunch")];
  const at = hour => getNextMeals(meals, new Date(2026, 11, 23, hour, 30)).map(entry => entry.id);
  assert.deepEqual([at(12), at(20), at(22)], [[1, 2], [1, 2], [3]]);
  meals[0].isCooked = true;
  assert.deepEqual(at(20), [2]);
  meals[1].isCooked = true;
  assert.deepEqual(at(18), [3]);
});
test("recipes show the first day they are planned", () => {
  const same = meal(5, "2026-12-26", "Dinner"); same.recipe.id = 101;
  const days = describePlannedDays([same, meal(1, today, "Dinner"), meal(2, today, "Lunch"), meal(3, "2026-12-25", "Lunch"), meal(4, today, "Snack", { isCooked: true })], today);
  assert.deepEqual([...days], [[101, "Planned tonight"], [102, "Planned today"], [103, "Planned Fri"]]);
});
test("planned meal links keep the plan and servings", () => {
  assert.equal(plannedMealUrl(meal(1, today, "Dinner", { plannedServings: 4 })), "/meals/101?mealPlanEntryId=1&servings=4");
  assert.equal(plannedMealUrl(meal(1, today, "Dinner")), "/meals/101?mealPlanEntryId=1");
});
