import { apiRequest } from "@/api/client";
import type { CreateRecipePayload } from "@/api/recipes";
import type { PlannedMeal } from "@/types/mealPlan";

export interface AddMealPlanEntryPayload {
  date: string;
  mealType: string;
  recipeId: number;
}

export function getMealPlan(start: string) {
  return apiRequest<PlannedMeal[]>(
    `/api/meal-plan/week?start=${encodeURIComponent(start)}`,
  );
}

export function addMealPlanEntry(payload: AddMealPlanEntryPayload) {
  return apiRequest<{ id: number }>("/api/meal-plan", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}


export interface AddMealPlanEntriesPayload {
  date: string;
  mealType: string;
  recipeIds: number[];
}

// One request allows selecting two dinners at once; the API saves both atomically.
export function addMealPlanEntries(payload: AddMealPlanEntriesPayload) {
  return apiRequest<{ ids: number[] }>("/api/meal-plan/batch", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function deleteMealPlanEntry(id: number) {
  return apiRequest<void>(`/api/meal-plan/${id}`, {
    method: "DELETE",
  });
}
export function moveMealPlanEntry(id: number, date: string) {
  return apiRequest<void>(`/api/meal-plan/${id}/move`, {
    method: "PATCH",
    body: JSON.stringify({ date }),
  });
}


export interface WeeklyPlanOptions {
  start: string;
  mealTypes: string[];
  skipDates: string[];
  dutyDates: string[];
  maxMissing: number;
  assumeStaples: boolean;
  dutyMaxMinutes: number;
  maxMinutes: number | null;
  maxCalories: number | null;
  minProtein: number | null;
  allowRepeats: boolean;
  seed: number;
  includeOnline: boolean;
  preferMissingLimit: boolean;
  previousRecipeNames?: string[];
  keepMeals?: (AddMealPlanEntryPayload & {externalId?:string; servings?:number})[];
  rejectedRecipeNames?: string[];
  servings: number;
  discoveryLevel: "familiar"|"balanced"|"adventurous";
  preferredCuisines: string[];
}
export interface WeeklyPlanSuggestion {
  recipeId: number; name: string; imageUrl: string | null;
  servings: number; totalTimeMinutes: number; availablePercent: number;
  missingIngredients: string[]; unverifiedIngredients: string[];
  expiringIngredients: { name: string; expiryDate: string }[];
  assumedStaples: string[];
  matchedMainIngredients?: string[];
  mainIngredientCoverage?: number;
  possibleSubstitutions?: string[];
  webRecipe?: {externalId:string; sourceName:string; sourceUrl:string; license:string; licenseUrl:string; attribution?:string|null; recipe:CreateRecipePayload} | null;
}
export interface WeeklyPlanSlot {
  date: string; mealType: string; status: "existing" | "skipped" | "suggested" | "unfilled";
  suggestion: WeeklyPlanSuggestion | null; calories: number | null;
  proteinGrams: number | null; reason: string | null;
}
export interface WeeklyPlanDraft { slots: WeeklyPlanSlot[]; savedCandidates: number; onlineCandidates: number; unavailableSources: string[] }
export function generateWeeklyPlan(options: WeeklyPlanOptions) {
  return apiRequest<WeeklyPlanDraft>("/api/meal-plan/weekly-draft", {
    method: "POST", body: JSON.stringify({...options,withDetails:true}),
  });
}
export function saveWeeklyPlan(start: string, entries: (AddMealPlanEntryPayload & {externalId?:string; servings?:number})[]) {
  return apiRequest<{ids: number[]; imported: number}>("/api/meal-plan/weekly-save", {
    method: "POST", body: JSON.stringify({ start, entries }),
  });
}
