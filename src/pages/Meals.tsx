import PageHeader from "@/components/PageHeader";
import SectionHeader from "@/components/SectionHeader";
import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Plus, Search, Sparkles, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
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

const views = [["recipes", "Recipes"], ["week", "Meal plan"]] as const;

export default function MealsPage() {
  const [params, setParams] = useSearchParams();
  const asked = params.get("view"), view = asked === "week" || asked === "discover" ? asked : "recipes";
  const term = params.get("q") ?? "";
  const [searching, setSearching] = useState(term !== "" || params.has("mealType") || params.has("cuisine"));
  const [planning, setPlanning] = useState(false);

  function setParam(key: string, value: string, fallback = "") {
    setParams(current => {
      const next = new URLSearchParams(current);
      if (!value || value === fallback) next.delete(key); else next.set(key, value);
      return next;
    }, { replace: true });
  }

  return <main className="mx-auto min-h-dvh w-full px-4 pb-28 pt-6 sm:px-6 sm:pt-10 lg:px-8">
    {view === "discover" ? <PageHeader title="Discover" back={{ label: "Meals", to: "/meals" }} />
      : <SectionHeader title="Meals" actions={view === "week"
        ? <button type="button" aria-label="Auto-plan a week" aria-expanded={planning} onClick={() => setPlanning(!planning)} className="nook-fill inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-emerald-800 dark:text-emerald-300"><Sparkles size={18} aria-hidden="true" className="max-[359px]:hidden" />Auto-plan</button>
        : <><button type="button" aria-expanded={searching} aria-label={searching ? "Close search" : "Search and filter recipes"} className="nook-header-action"
            onClick={() => { if (searching) setParam("q", ""); setSearching(value => !value); }}>{searching ? <X size={20} /> : <Search size={20} />}</button>
          <Link to="/meals/new" aria-label="Add recipe" className="nook-header-action nook-primary"><Plus size={22} /></Link></>}>
        <div role="group" aria-label="Meals view" className="nook-segmented">
          {views.map(([key, label]) => <button key={key} type="button" aria-pressed={view === key} onClick={() => setParam("view", key, "recipes")}>{label}</button>)}
        </div>
      </SectionHeader>}

    {view === "week" ? <WeekPlan planning={planning} /> : view === "discover" ? <MealSuggestions alwaysOpen />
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
  if (error) return <div role="alert" className="nook-card mt-6 rounded-3xl p-6">
    <p className="font-medium">Couldn't load your recipes</p><p className="mt-1 text-sm text-stone-500 dark:text-stone-400">Check your connection to Nook, then open Meals again.</p></div>;
  if (!recipes.length) return <div className="nook-card mt-6 rounded-3xl p-8 text-center">
    <p className="font-medium">No recipes yet</p><p className="mt-1 text-sm text-stone-500 dark:text-stone-400">Add one of your own, or <Link to="/meals?view=discover" className="font-medium text-emerald-800 underline underline-offset-4 dark:text-emerald-300">find something to cook</Link>.</p></div>;

  return <>
    {searching ? <div className="relative">
      <Search size={18} aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-500" />
      <input type="search" autoFocus aria-label="Search recipes" placeholder="Name, meal or cuisine" defaultValue={filters.searchTerm} onChange={event => setParam("q", event.target.value)}
        className="nook-field h-12 w-full rounded-2xl pl-11 pr-4 text-base" />
    </div> : <Link to="/meals?view=discover" className="nook-card nook-row mb-4 flex min-h-12 items-center gap-3 px-4 font-medium text-emerald-800 dark:text-emerald-300 sm:max-w-md">
      <Sparkles size={19} aria-hidden="true" /><span className="min-w-0 flex-1">Find something to cook</span><ChevronRight size={18} aria-hidden="true" className="text-stone-400" /></Link>}
    <div className={searching ? undefined : "hidden sm:block"}>
    <RecipeCategoryTabs options={categories} selected={filters.mealType} onChange={value => setParam("mealType", value, "All")}>
      {cuisines.length > 0 && <select aria-label="Filter by cuisine" value={filters.cuisine} onChange={event => setParam("cuisine", event.target.value, "All")}
        className={"h-10 max-w-40 shrink-0 rounded-full border px-3 text-sm font-medium outline-none focus-visible:outline-2 focus-visible:outline-emerald-600 " + (filters.cuisine === "All"
          ? "border-transparent bg-fill text-stone-800 dark:text-stone-200" : "border-transparent bg-emerald-900 text-white")}>
        <option value="All">Any cuisine</option>{cuisines.map(cuisine => <option key={cuisine}>{cuisine}</option>)}</select>}
    </RecipeCategoryTabs></div>
    {filtered && <p className="mb-1 flex items-center justify-between text-sm text-stone-500 dark:text-stone-400"><span aria-live="polite">{visible.length} of {recipes.length} recipes</span>
      <button type="button" onClick={onClear} className="min-h-10 font-medium text-emerald-800 dark:text-emerald-300">Clear filters</button></p>}
    {visible.length ? <ul className="nook-list grid grid-cols-1 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
      {visible.map(recipe => <li key={recipe.id} className="min-w-0"><RecipeCard recipe={recipe} query={query} planned={plannedDays.get(recipe.id)} /></li>)}
    </ul> : <p className="mt-6 text-center text-sm text-stone-500 dark:text-stone-400">No recipes match. Try fewer filters.</p>}
  </>;
}
