// Adds a group of recipes/imports files through Nook's recipe API, skipping names that already exist.
// Usage (Node.js 22+): node scripts/import-recipes.mjs https://YOUR-NOOK-URL FILE-PREFIX [--apply]
// Example prefix: coffee- . Without --apply, only lists what would be created.
// If Nook asks for sign-in, set NOOK_PASSWORD (and NOOK_USERNAME for a member account).
import { readdir, readFile } from "node:fs/promises";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const [urlArg, prefix, ...extra] = args.filter(arg => arg !== "--apply");
if (!urlArg || !prefix || extra.length || prefix.startsWith("--")) {
  console.error("Usage: node scripts/import-recipes.mjs https://YOUR-NOOK-URL FILE-PREFIX [--apply]");
  process.exit(1);
}
const base = new URL(urlArg);
if (!["http:", "https:"].includes(base.protocol) || base.username || base.password) {
  throw new Error("Provide your Nook HTTP(S) URL without embedded credentials.");
}

const folder = new URL("../recipes/imports/", import.meta.url);
const files = (await readdir(folder)).filter(file => file.startsWith(prefix) && file.endsWith(".json")).sort();
if (!files.length) throw new Error("No recipe files start with " + prefix);
const recipes = await Promise.all(files.map(async file => JSON.parse(await readFile(new URL(file, folder), "utf8"))));
const key = name => name.trim().toLowerCase();

let token = null;
async function request(method, path, body) {
  const response = await fetch(new URL(path, base), {
    method,
    headers: {
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  if (response.status === 401 && !token) throw new Error("Nook needs a correct sign-in. Set NOOK_PASSWORD, and NOOK_USERNAME for a member account.");
  if (!response.ok) throw new Error(method + " " + path + " failed: HTTP " + response.status);
  return response.status === 204 ? null : response.json();
}

if (process.env.NOOK_PASSWORD) {
  const login = { username: process.env.NOOK_USERNAME ?? null, password: process.env.NOOK_PASSWORD, wantToken: true };
  token = (await request("POST", "/api/auth/login", login)).token;
}

try {
  // Nook drops unknown categories without an error, so check them before saving anything.
  const options = await request("GET", "/api/recipes/options");
  const known = new Set(options.mealTypes.map(key));
  const unknown = [...new Set(recipes.flatMap(recipe => recipe.mealTypes ?? []))].filter(type => !known.has(key(type)));
  if (unknown.length) throw new Error("Nook does not have these categories yet: " + unknown.join(", ") + ". Deploy the latest version first.");

  const existing = new Set((await request("GET", "/api/recipes")).map(item => key(item.name)));
  for (const recipe of recipes) {
    if (existing.has(key(recipe.name))) {
      console.log("Skip (already exists): " + recipe.name);
      continue;
    }
    if (apply) await request("POST", "/api/recipes", recipe);
    console.log((apply ? "Added: " : "Would add: ") + recipe.name);
  }
  if (apply) {
    const saved = new Set((await request("GET", "/api/recipes")).map(item => key(item.name)));
    const missing = recipes.filter(recipe => !saved.has(key(recipe.name)));
    if (missing.length) throw new Error("Could not verify: " + missing.map(recipe => recipe.name).join(", "));
    console.log("All " + recipes.length + " recipes verified in Nook.");
  } else {
    console.log("Preview only; nothing saved. Add --apply to save.");
  }
} finally {
  if (token) await request("POST", "/api/auth/logout").catch(() => {});
}
