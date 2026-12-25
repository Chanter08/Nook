import { ShoppingBasket } from "lucide-react";
import { formatIngredientAmount } from "@/lib/recipe";

interface DisplayIngredient {
  name: string;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
}

interface RecipeIngredientsProps {
  ingredients: DisplayIngredient[];
  addingToShopping?: boolean;
  addedToShopping?: boolean;
  onAddToShopping?: () => void;
}

function RecipeIngredients({
  ingredients,
  addingToShopping = false,
  addedToShopping = false,
  onAddToShopping,
}: RecipeIngredientsProps) {
  return (
    <section className="mt-10">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-stone-900 dark:text-stone-100">Ingredients</h2>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            {ingredients.length} {ingredients.length === 1 ? "ingredient" : "ingredients"}
          </p>
        </div>

        {onAddToShopping && (
          <button type="button" onClick={onAddToShopping} disabled={addingToShopping} className="flex shrink-0 items-center gap-2 rounded-full nook-fill min-h-11 px-4 text-sm font-medium text-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 dark:text-emerald-300">
            <ShoppingBasket size={17} />
            {addingToShopping ? "Adding..." : addedToShopping ? "Added ✓" : "Add to shopping"}
          </button>
        )}
      </div>

      <div className="nook-card mt-4 divide-y divide-line px-4">
        {ingredients.map((ingredient, index) => (
          <div key={`${ingredient.name}-${index}`} className="grid min-h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
            <div className="min-w-0 text-[15px] leading-snug">
              <p className="break-words text-stone-800 dark:text-stone-200">{ingredient.name}</p>
              {ingredient.notes && <p className="mt-0.5 break-words text-xs text-stone-500 dark:text-stone-400">{ingredient.notes}</p>}
            </div>
            <p className="max-w-[140px] text-right text-[15px] leading-snug text-stone-500 dark:text-stone-400">{formatIngredientAmount({ ...ingredient, notes: null })}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export default RecipeIngredients;