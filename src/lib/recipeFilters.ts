import type { RecipeSummary } from "@/types/recipe";

export interface RecipeFilters {
  searchTerm: string;
  mealType: string;
  cuisine: string;
}

export function filterRecipes(recipes: RecipeSummary[], filters: RecipeFilters) {
  const search = filters.searchTerm.trim().toLowerCase();

  return recipes.filter((recipe) => {
    const searchableText = [
      recipe.name,
      recipe.description ?? "",
      ...recipe.mealTypes,
      ...recipe.cuisines
    ]
      .join(" ")
      .toLowerCase();

    const matchesSearch = !search || searchableText.includes(search);
    const matchesMealType = filters.mealType === "All" || recipe.mealTypes.includes(filters.mealType);
    const matchesCuisine = filters.cuisine === "All" || recipe.cuisines.includes(filters.cuisine);

    return matchesSearch && matchesMealType && matchesCuisine;
  });
}

export function getRecipeFilterQuery(filters: RecipeFilters) {
  const params = new URLSearchParams();

  if (filters.searchTerm.trim()) params.set("q", filters.searchTerm.trim());
  if (filters.mealType !== "All") params.set("mealType", filters.mealType);
  if (filters.cuisine !== "All") params.set("cuisine", filters.cuisine);

  const query = params.toString();
  return query ? `?${query}` : "";
}

export interface RecipeCategoryOption {
  value: string;
  count: number;
}

const categoryOrder = [
  "Breakfast", "Lunch", "Dinner", "Appetiser", "Starter", "Side", "Snack",
  "Dessert", "Bread", "Baking", "Dough", "Sauce", "Dip", "Spread",
  "Marinade", "Condiment", "Drink", "Coffee",
];

function categoryRank(category: string) {
  const rank = categoryOrder.findIndex(name => name.toLowerCase() === category.toLowerCase());
  return rank === -1 ? categoryOrder.length : rank;
}

// Category counts are faceted by the current search and cuisine, never the
// selected category. Each recipe counts once per tag and once in All.
export function getRecipeCategoryOptions(
  recipes: RecipeSummary[],
  filters: RecipeFilters,
): RecipeCategoryOption[] {
  const categories = new Set(recipes.flatMap(recipe => recipe.mealTypes).filter(type => type !== "All"));
  if (filters.mealType !== "All") categories.add(filters.mealType);

  const matching = filterRecipes(recipes, { ...filters, mealType: "All" });
  const counts = new Map<string, number>();
  for (const recipe of matching) {
    for (const category of new Set(recipe.mealTypes)) {
      counts.set(category, (counts.get(category) ?? 0) + 1);
    }
  }

  return [
    { value: "All", count: matching.length },
    ...Array.from(categories)
      .sort((a, b) => categoryRank(a) - categoryRank(b) || a.localeCompare(b))
      .map(value => ({ value, count: counts.get(value) ?? 0 })),
  ];
}
