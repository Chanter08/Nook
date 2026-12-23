import { useEffect, useMemo, useState } from "react";
import { Plus, Search, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import ThemeToggle from "@/components/ThemeToggle";
import MealSuggestions from "@/components/meals/MealSuggestions";
import RecipeCard from "@/components/meals/RecipeCard";
import RecipeCategoryTabs from "@/components/meals/RecipeCategoryTabs";
import WeekPlan from "@/components/meals/WeekPlan";
import { getMealPlan } from "@/api/mealPlan";
import { getRecipes } from "@/api/recipes";
import { localDate } from "@/api/household";
import { describePlannedDays } from "@/lib/homeDashboard";
import { filterRecipes, getRecipeCategoryOptions, getRecipeFilterQuery } from "@/lib/recipeFilters";
import type { PlannedMeal } from "@/types/mealPlan";
import type { RecipeSummary } from "@/types/recipe";

const views = [["recipes", "Recipes"], ["week", "Meal plan"], ["discover", "Discover"]] as const;

export default function MealsPage() {
  const [params, setParams] = useSearchParams();
  const view = views.some(([key]) => key === params.get("view")) ? params.get("view") : "recipes";
  const term = params.get("q") ?? "";
  const [searching, setSearching] = useState(term !== "");

  function setParam(key: string, value: string, fallback = "") {
    setParams(current => {
      const next = new URLSearchParams(current);
      if (!value || value === fallback) next.delete(key); else next.set(key, value);
      return next;
    }, { replace: true });
  }

  return <main className="mx-auto min-h-dvh w-full px-4 pb-28 pt-6 sm:px-6 sm:pt-10 lg:px-8">
    <header className="flex items-center justify-between gap-3">
      <h1 className="text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">Meals</h1>
      <div className="flex items-center gap-1.5 sm:gap-2">
        <ThemeToggle />
        {view === "recipes" && <button type="button" aria-expanded={searching} aria-label={searching ? "Close search" : "Search recipes"} className="nook-header-action"
          onClick={() => { if (searching) setParam("q", ""); setSearching(value => !value); }}>{searching ? <X size={20} /> : <Search size={20} />}</button>}
        <Link to="/meals/new" aria-label="Add recipe" className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-900 text-white transition hover:bg-emerald-800 dark:bg-emerald-700 dark:hover:bg-emerald-600"><Plus size={21} /></Link>
      </div>
    </header>

    <div role="group" aria-label="Meals view" className="mt-4 flex rounded-2xl bg-stone-100 p-1 dark:bg-white/[0.06] sm:max-w-md">
      {views.map(([key, label]) => <button key={key} type="button" aria-pressed={view === key} onClick={() => setParam("view", key, "recipes")}
        className={"min-h-10 flex-1 rounded-xl px-2 text-sm font-medium transition " + (view === key ? "bg-white text-emerald-900 shadow-sm dark:bg-emerald-700 dark:text-white" : "text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white")}>{label}</button>)}
    </div>

    {view === "week" ? <WeekPlan /> : view === "discover" ? <MealSuggestions alwaysOpen />
      : <Recipes params={params} setParam={setParam} searching={searching} onClear={() => { setSearching(false); setParams(new URLSearchParams(), { replace: true }); }} />}
  </main>;
}

function Recipes({ params, setParam, searching, onClear }: {
  params: URLSearchParams; setParam: (key: string, value: string, fallback?: string) => void; searching: boolean; onClear: () => void;
}) {
  const [recipes, setRecipes] = useState<RecipeSummary[]>([]);
  const [planned, setPlanned] = useState<PlannedMeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    getRecipes().then(setRecipes).catch((cause: unknown) => { console.error("Recipe error:", cause); setError(true); }).finally(() => setLoading(false));
    // Only adds a "planned" note, so the list works without it.
    getMealPlan(localDate()).then(setPlanned).catch(() => {});
  }, []);

  const filters = useMemo(() => ({ searchTerm: params.get("q") ?? "", mealType: params.get("mealType") ?? "All", cuisine: params.get("cuisine") ?? "All" }), [params]);
  const categories = useMemo(() => getRecipeCategoryOptions(recipes, filters), [recipes, filters]);
  const cuisines = useMemo(() => [...new Set([...recipes.flatMap(recipe => recipe.cuisines), ...(filters.cuisine === "All" ? [] : [filters.cuisine])])].sort(), [recipes, filters.cuisine]);
  const visible = useMemo(() => filterRecipes(recipes, filters), [recipes, filters]);
  const plannedDays = useMemo(() => describePlannedDays(planned, localDate()), [planned]);
  const filtered = filters.searchTerm.trim() !== "" || filters.mealType !== "All" || filters.cuisine !== "All";
  const query = getRecipeFilterQuery(filters);

  if (loading) return <p role="status" className="mt-6 text-sm text-stone-500 dark:text-stone-400">Loading recipes…</p>;
  if (error) return <div role="alert" className="mt-6 rounded-3xl bg-stone-100 p-6 dark:bg-white/[0.05]">
    <p className="font-medium">Couldn't load your recipes</p><p className="mt-1 text-sm text-stone-500 dark:text-stone-400">Check your connection to Nook, then open Meals again.</p></div>;
  if (!recipes.length) return <div className="mt-6 rounded-3xl bg-stone-100 p-8 text-center dark:bg-white/[0.05]">
    <p className="font-medium">No recipes yet</p><p className="mt-1 text-sm text-stone-500 dark:text-stone-400">Add one of your own, or find ideas under Discover.</p></div>;

  return <>
    {searching && <div className="relative mt-3">
      <Search size={18} aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-500" />
      <input type="search" autoFocus aria-label="Search recipes" placeholder="Name, meal or cuisine" defaultValue={filters.searchTerm} onChange={event => setParam("q", event.target.value)}
        className="h-12 w-full rounded-2xl border border-stone-200 bg-stone-50 pl-11 pr-4 text-base outline-none focus:border-emerald-700 dark:border-white/[0.08] dark:bg-white/[0.05] dark:focus:border-emerald-500" />
    </div>}
    <RecipeCategoryTabs options={categories} selected={filters.mealType} onChange={value => setParam("mealType", value, "All")}>
      {cuisines.length > 0 && <select aria-label="Filter by cuisine" value={filters.cuisine} onChange={event => setParam("cuisine", event.target.value, "All")}
        className={"h-10 max-w-40 shrink-0 rounded-full border px-3 text-sm font-medium outline-none focus-visible:outline-2 focus-visible:outline-emerald-600 " + (filters.cuisine === "All"
          ? "border-stone-200 bg-white text-stone-700 dark:border-white/[0.09] dark:bg-[#2b2826] dark:text-stone-200" : "border-emerald-900 bg-emerald-900 text-white dark:border-emerald-600 dark:bg-emerald-700")}>
        <option value="All">Any cuisine</option>{cuisines.map(cuisine => <option key={cuisine}>{cuisine}</option>)}</select>}
    </RecipeCategoryTabs>
    {filtered && <p className="mb-1 flex items-center justify-between text-sm text-stone-500 dark:text-stone-400"><span aria-live="polite">{visible.length} of {recipes.length} recipes</span>
      <button type="button" onClick={onClear} className="min-h-10 font-medium text-emerald-800 dark:text-emerald-300">Clear filters</button></p>}
    {visible.length ? <ul className="-mx-2 grid grid-cols-1 sm:mx-0 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
      {visible.map(recipe => <li key={recipe.id} className="min-w-0"><RecipeCard recipe={recipe} query={query} planned={plannedDays.get(recipe.id)} /></li>)}
    </ul> : <p className="mt-6 text-center text-sm text-stone-500 dark:text-stone-400">No recipes match. Try fewer filters.</p>}
  </>;
}
