import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { formatDay } from "@/lib/dates";
import { apiRequest, assetUrl } from "@/api/client";
import type { CreateRecipePayload } from "@/api/recipes";

interface WebRecipe {
  externalId: string;
  sourceName: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
  canImport?: boolean;
  hasIngredientData?: boolean;
  attribution?: string | null;
  recipe: CreateRecipePayload;
}

interface Suggestion {
  recipeId: number;
  webRecipe?: WebRecipe | null;
  name: string;
  imageUrl: string | null;
  servings: number;
  totalTimeMinutes: number;
  score: number;
  availablePercent: number;
  missingIngredients: string[];
  unverifiedIngredients: string[];
  assumedStaples?: string[];
  expiringIngredients: { name: string; expiryDate: string }[];
}

function dateKey(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")].join("-");
}

export default function MealSuggestions({ date, mealType, onSelect, selectedIds = [], initiallyOpen = false, initialQuery = "", initialExternal = false, initialMode = "expiry", alwaysOpen = false }: {
  /** The page is already about finding recipes, so there is nothing to fold away. */
  alwaysOpen?: boolean;
  date?: Date;
  mealType?: string;
  onSelect?: (id: number) => void;
  selectedIds?: number[];
  initiallyOpen?: boolean;
  initialQuery?: string;
  initialExternal?: boolean;
  initialMode?: string;
}) {
  const [open, setOpen] = useState(initiallyOpen || alwaysOpen);
  const [mode, setMode] = useState(initialMode);
  const [query, setQuery] = useState(initialQuery);
  const [maxMissing, setMaxMissing] = useState("2");
  const [assumeStaples, setAssumeStaples] = useState(true);
  const [external, setExternal] = useState(initialExternal);
  const [source, setSource] = useState("all");
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const [includeNearMatches, setIncludeNearMatches] = useState(true);
  const [offset, setOffset] = useState(0);
  const [exhausted, setExhausted] = useState(false);
  const [searchKey, setSearchKey] = useState("");
  const [results, setResults] = useState<Suggestion[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const today = dateKey(new Date());
  const target = date ? dateKey(date) : today;

  const currentKey = JSON.stringify([target, today, mealType, mode, query.trim(), maxMissing, assumeStaples, external, includeNearMatches, source]);
  const visibleResults = searchKey === currentKey ? results : null;
  const hasMore = searchKey === currentKey && !exhausted;

  async function find(append = false) {
    const nextOffset = append && visibleResults ? offset : 0;
    setLoading(true);
    setError("");
    if (!append) { setResults(null); setOffset(0); setExhausted(false); }
    setSearchKey(currentKey);
    const params = new URLSearchParams({ date: target, today, mode, maxMissing, assumeStaples: String(assumeStaples), external: String(external),
      offset: String(nextOffset), source, withSources: "true", includeNearMatches: String(external && includeNearMatches && maxMissing !== "0") });
    if (query.trim()) params.set("q", query.trim());
    if (mealType && mealType !== "All") params.set("mealType", mealType);
    try {
      const response = await apiRequest<{results: Suggestion[]; unavailableSources: string[]}>("/api/meal-plan/suggestions?" + params);
      const page = response.results;
      setUnavailable(response.unavailableSources);
      setResults(previous => {
        const combined = append ? [...(previous ?? []), ...page] : page;
        const seen = new Set<string>();
        return combined.filter(r => {
          const key = r.webRecipe ? "web:" + r.webRecipe.externalId : "saved:" + r.recipeId;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      });
      setOffset(nextOffset + page.length);
      setExhausted(page.length < 12);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't find meal suggestions.");
    } finally { setLoading(false); }
  }

  return (
    <section className="my-4 rounded-2xl border border-emerald-200 p-4 dark:border-emerald-800">
      {alwaysOpen ? <h2 className="text-lg font-semibold">Find something to cook</h2> : <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-300">
        <Sparkles size={19} /> Discover & suggest recipes
      </button>}
      {open && <div className="mt-3 space-y-3">
        <p className="text-sm text-stone-500 dark:text-stone-400">Search by dish or ingredient, or let Nook suggest meals from your pantry for {target === today ? "today" : formatDay(target)}. Stock is not deducted.</p>
        <div className="flex flex-wrap gap-2">
          {[false, true].map(online => <button key={String(online)} type="button" disabled={loading}
            aria-pressed={external === online} onClick={() => { setExternal(online); setResults(null); setError(""); }}
            className={`rounded-xl border px-3 py-2 text-sm ${external === online ? "border-emerald-700 bg-emerald-800 text-white" : "border-stone-200 dark:border-white/10"}`}>
            {online ? "Discover online recipes" : "My Nook recipes"}
          </button>)}
        </div>
        {external && <div className="space-y-2">
          <label className="block text-sm">Recipe sources
            <select disabled={loading} value={source} onChange={e=>{setSource(e.target.value);if(e.target.value==="publishers")setMode("discover");setResults(null);setError("");}} className="mt-1 block w-full rounded-xl border border-stone-200 bg-transparent p-2 dark:border-white/10 dark:bg-[#292e2a]">
              <option value="all">All recipe sources</option><option value="everyday">Nook Everyday (original recipes)</option><option value="open-corpus">Open Recipe Corpus (cookbooks)</option><option value="forkue">Forkue (ingredient cards)</option><option value="publishers">Publisher websites (recent posts)</option><option value="unitools">UniTools (open catalogue)</option>
            </select>
          </label>
          <p className="text-xs text-stone-500 dark:text-stone-400">Searches cached catalogues and recent publisher feed titles. Pantry details and search text stay on your server. Some sources provide links rather than full recipes; no general web scraping or AI-generated images.</p>
          {source==="publishers"&&<p className="text-xs text-stone-500 dark:text-stone-400">Recent posts have no ingredient data or meal-type metadata. Browse without pantry restrictions; open the original page for the recipe.</p>}
        </div>}
        <label className="block text-sm">Dish or ingredient (optional)
          <input type="search" maxLength={200} disabled={loading} value={query} onChange={e => setQuery(e.target.value)}
            placeholder="Chicken, pasta, curry…" className="mt-1 w-full rounded-xl border border-stone-200 bg-transparent p-2 dark:border-white/10" />
        </label>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-sm">Prioritise
            <select disabled={loading} value={mode} onChange={e => { setMode(e.target.value); if(source==="publishers"&&e.target.value!=="discover")setSource("all"); setResults(null); }}
              className="mt-1 block w-full rounded-xl border border-stone-200 bg-transparent p-2 dark:border-white/10 dark:bg-[#292e2a]">
              <option value="discover">Search without pantry restrictions</option><option value="expiry">Use before expiry</option><option value="available">Cook with what I have</option>
              <option value="quick">Something quick</option><option value="variety">Something different</option>
            </select>
          </label>
          {mode !== "discover" && <label className="text-sm">Maximum missing / unverified
            <select disabled={loading} value={maxMissing} onChange={e => { setMaxMissing(e.target.value); setResults(null); }}
              className="mt-1 block w-full rounded-xl border border-stone-200 bg-transparent p-2 dark:border-white/10 dark:bg-[#292e2a]">
              <option value="0">None</option><option value="2">2</option><option value="5">5</option><option value="100">Any</option>
            </select>
          </label>}
        </div>
        <label className="flex items-start gap-2 text-sm text-stone-700 dark:text-stone-300">
          <input type="checkbox" checked={assumeStaples} disabled={loading}
            onChange={event => { setAssumeStaples(event.target.checked); setResults(null); }}
            className="mt-1 accent-emerald-700" />
          <span>Assume common kitchen staples are available
            <span className="block text-xs text-stone-500 dark:text-stone-400">Water, salt, olive oil and black pepper are ignored if not tracked. Tracked stock still counts.</span>
          </span>
        </label>
        {mode !== "discover" && external && maxMissing !== "0" && maxMissing !== "100" && <label className="flex items-start gap-2 text-sm text-stone-700 dark:text-stone-300">
          <input type="checkbox" checked={includeNearMatches} disabled={loading}
            onChange={event => { setIncludeNearMatches(event.target.checked); setResults(null); }}
            className="mt-1 accent-emerald-700" />
          <span>Include near matches
            <span className="block text-xs text-stone-500 dark:text-stone-400">Show recipes using some of your pantry even if they exceed your missing ingredient limit. Strict matches come first; near matches are labelled.</span>
          </span>
        </label>}
        <button type="button" disabled={loading || target < today || (!!visibleResults && !hasMore)} onClick={() => void find(!!visibleResults)}
          className="rounded-xl bg-emerald-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
          {loading ? "Finding meals…" : visibleResults ? hasMore ? "Find more recipes" : "All matches shown" : "Find recipes"}
        </button>
        {target < today && <p className="text-sm text-stone-500 dark:text-stone-400">Suggestions are available for today and future dates.</p>}
        {external&&visibleResults&&unavailable.length>0&&<p role="status" className="text-xs text-amber-700 dark:text-amber-300">Some sources are temporarily unavailable: {unavailable.join(", ")}. Showing available sources.</p>}
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-300">{error}</p>}
        <div aria-live="polite">
          {visibleResults?.length === 0 && <p className="text-sm text-stone-500 dark:text-stone-400">No matching recipes. Try a different search, source or pantry filter.</p>}
        </div>
        {visibleResults && visibleResults.length > 0 && <p className="text-sm text-stone-500 dark:text-stone-400" aria-live="polite">{visibleResults.length} unique recipes shown{!hasMore ? " · No more matches with these settings." : ""}</p>}
        {visibleResults?.map(r => <article key={r.webRecipe?.externalId ?? r.recipeId} className="flex gap-3 rounded-xl border border-stone-200 p-3 dark:border-white/10">
          {r.imageUrl && <img src={assetUrl(r.imageUrl) ?? undefined} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />}
          <div className="min-w-0 flex-1 space-y-1">
            {r.webRecipe ? <p className="font-semibold">{r.name}</p> :
              <Link to={"/meals/" + r.recipeId} className="font-semibold hover:underline">{r.name}</Link>}
            {r.webRecipe && <p className="text-xs text-stone-500 dark:text-stone-400">Online recipe · {r.webRecipe.sourceUrl?<a href={r.webRecipe.sourceUrl} target="_blank" rel="noreferrer" className="underline">{r.webRecipe.sourceName}</a>:r.webRecipe.sourceName} {r.webRecipe.licenseUrl && <>· <a href={r.webRecipe.licenseUrl} target="_blank" rel="noreferrer" className="underline">{r.webRecipe.license}</a></>}</p>}
            {r.webRecipe?.attribution && <p className="text-xs text-stone-500 dark:text-stone-400">{r.webRecipe.attribution}</p>}
            {r.webRecipe?.hasIngredientData===false?<p className="text-xs text-stone-500 dark:text-stone-400">Publisher post · pantry coverage not available</p>:<p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">{r.availablePercent}% estimated tracked ingredient coverage · {r.servings} servings{r.totalTimeMinutes > 0 ? " · " + r.totalTimeMinutes + " min" : ""}</p>}
            {mode !== "discover" && r.webRecipe && r.missingIngredients.length + r.unverifiedIngredients.length > Number(maxMissing) &&
              <p className="text-xs text-amber-700 dark:text-amber-300">Near match · {r.missingIngredients.length + r.unverifiedIngredients.length} missing or unverified ingredients</p>}
            {r.expiringIngredients.length > 0 && <p className="text-xs text-amber-700 dark:text-amber-300">Use before expiry: {r.expiringIngredients.map(i => i.name + " (" + formatDay(i.expiryDate) + ")").join(", ")}</p>}
            {r.missingIngredients.length > 0 && <p className="text-xs">Missing or insufficient: {r.missingIngredients.join(", ")}</p>}
            {!!r.assumedStaples?.length && <p className="text-xs text-stone-500 dark:text-stone-400">Assumed staples: {r.assumedStaples.join(", ")}</p>}
            {r.unverifiedIngredients.length > 0 && <p className="text-xs">Check amounts or units: {r.unverifiedIngredients.join(", ")}</p>}
            {r.webRecipe?.canImport===false && <a href={r.webRecipe.sourceUrl} target="_blank" rel="noreferrer" className="inline-block rounded-lg border border-emerald-600 px-3 py-1 text-sm text-emerald-700 dark:text-emerald-300">Open original recipe / post</a>}
            {r.webRecipe && r.webRecipe.canImport!==false && <Link to="/meals/new" state={{ importedRecipe: r.webRecipe,
              plan: onSelect && mealType ? { date: target, mealType } : undefined }}
              className="inline-block rounded-lg border border-emerald-600 px-3 py-1 text-sm text-emerald-700 dark:text-emerald-300">Review and save recipe</Link>}
            {!r.webRecipe && onSelect && <button type="button" aria-pressed={selectedIds.includes(r.recipeId)} onClick={() => onSelect(r.recipeId)}
              className="mt-1 rounded-lg border border-emerald-600 px-3 py-1 text-sm text-emerald-700 dark:text-emerald-300">{selectedIds.includes(r.recipeId) ? "Selected — remove" : "Select recipe"}</button>}
          </div>
        </article>)}
      </div>}
    </section>
  );
}
