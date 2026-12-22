import { useState } from "react";
import { useLocation } from "react-router-dom";
import RecipeForm, { type RecipeSource } from "@/components/recipe/RecipeForm";
import type { CreateRecipePayload } from "@/api/recipes";

export default function AddRecipePage() {
  const state = useLocation().state as { importedRecipe?: RecipeSource & { recipe: CreateRecipePayload }; plan?: { date: string; mealType: string } } | null;
  const [file, setFile] = useState<{ recipe: CreateRecipePayload; count: number } | null>(null);
  // A new key fills the form again when another file is chosen.
  return <RecipeForm key={file?.count ?? 0} draft={file?.recipe ?? state?.importedRecipe?.recipe}
    source={file ? undefined : state?.importedRecipe} plan={state?.plan}
    onFile={recipe => setFile(old => ({ recipe, count: (old?.count ?? 0) + 1 }))} />;
}
