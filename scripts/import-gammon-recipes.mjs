// Imports only the Christmas gammon collection through Nook's existing recipe API.
// Usage (Node.js 22+): node scripts/import-gammon-recipes.mjs https://YOUR-NOOK-URL [--apply]
// Without --apply, only lists what would be created. Review the JSONs before applying.
import { readFile } from "node:fs/promises";
const args = process.argv.slice(2);
const urlArg = args.find(arg => !arg.startsWith("--"));
const apply = args.includes("--apply");
if (!urlArg || args.some(arg => arg !== urlArg && arg !== "--apply")) {
  console.error("Usage: node scripts/import-gammon-recipes.mjs https://YOUR-NOOK-URL [--apply]");
  process.exit(1);
}
const base = new URL(urlArg);
if (!["http:", "https:"].includes(base.protocol) || base.username || base.password) {
  throw new Error("Provide your Nook HTTP(S) URL without embedded credentials.");
}
const api = new URL("/api/recipes", base);
const files = [
  "gammon-honey-orange-dijon.json",
  "gammon-honey-pineapple.json",
  "gammon-honey-pineapple-glaze.json",
  "gammon-quick-pineapple-glaze.json",
  "gammon-honey-orange-glaze.json",
  "gammon-apple-mustard-jus.json",
  "gammon-apple-thyme-mustard-gravy.json"
];
const recipes = await Promise.all(files.map(async file =>
  JSON.parse(await readFile(new URL("../recipes/imports/" + file, import.meta.url), "utf8"))
));
const key = name => name.trim().toLowerCase();
async function request(method, recipe) {
  const response = await fetch(api, {
    method,
    headers: { Accept: "application/json", ...(recipe ? { "Content-Type": "application/json" } : {}) },
    ...(recipe ? { body: JSON.stringify(recipe) } : {}),
    redirect: "error",
    signal: AbortSignal.timeout(30000)
  });
  if (!response.ok) throw new Error(method + " " + api.pathname + " failed: HTTP " + response.status);
  return response.json();
}
const list = await request("GET");
if (!Array.isArray(list) || list.some(item => typeof item.name !== "string")) {
  throw new Error("Nook returned an unexpected recipe list. No recipes were added.");
}
const existing = new Set(list.map(item => key(item.name)));
for (const recipe of recipes) {
  if (existing.has(key(recipe.name))) {
    console.log("Skip (already exists): " + recipe.name);
    continue;
  }
  if (!apply) {
    console.log("Would add: " + recipe.name);
    continue;
  }
  const created = await request("POST", recipe);
  if (!Number.isInteger(created.id)) throw new Error("Unexpected create response; check Nook before retrying.");
  existing.add(key(recipe.name));
  console.log("Added #" + created.id + ": " + recipe.name);
}
if (!apply) {
  console.log("Preview only; nothing saved. Add --apply after reviewing the recipes.");
} else {
  const verified = new Set((await request("GET")).map(item => key(item.name)));
  const missing = recipes.filter(recipe => !verified.has(key(recipe.name)));
  if (missing.length) throw new Error("Could not verify: " + missing.map(recipe => recipe.name).join(", "));
  console.log("All " + recipes.length + " recipes verified in Nook.");
}
