import type { CreateRecipePayload } from "@/api/recipes";

const text = (value: unknown) => typeof value === "string" && value.trim() ? value.trim() : null;
const list = (value: unknown) => Array.isArray(value) ? value.map(text).filter((item): item is string => item !== null) : [];
const amount = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
const whole = (value: unknown) => { const n = amount(value); return n === null ? null : Math.round(n); };
const record = (value: unknown): Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};

/** Reads one recipe in the documented recipes/*.json format. Unknown fields are ignored. */
export function parseRecipeFile(contents: string): CreateRecipePayload {
  let data: unknown;
  try { data = JSON.parse(contents); }
  catch (cause) { throw new Error("This file is not valid JSON.", { cause }); }
  const recipe = record(data);
  const name = text(recipe.name);
  const ingredients = (Array.isArray(recipe.ingredients) ? recipe.ingredients : []).map(record).flatMap(item => {
    const ingredient = text(item.name);
    return ingredient ? [{ name: ingredient, quantity: amount(item.quantity), unit: text(item.unit), notes: text(item.notes) }] : [];
  });
  const steps = (Array.isArray(recipe.steps) ? recipe.steps : []).flatMap(item => {
    const instruction = text(item) ?? text(record(item).instruction);
    return instruction ? [{ instruction }] : [];
  });
  if (!name || !ingredients.length || !steps.length) throw new Error("The recipe file needs a name, ingredients and steps.");
  return { name, description: text(recipe.description), prepTimeMinutes: whole(recipe.prepTimeMinutes), cookTimeMinutes: whole(recipe.cookTimeMinutes),
    servings: whole(recipe.servings) || null, imageUrl: text(recipe.imageUrl), calories: whole(recipe.calories), proteinGrams: amount(recipe.proteinGrams),
    carbohydrateGrams: amount(recipe.carbohydrateGrams), fatGrams: amount(recipe.fatGrams), mealTypes: list(recipe.mealTypes), cuisines: list(recipe.cuisines), ingredients, steps };
}
