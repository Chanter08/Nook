import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getRecipe } from "@/api/recipes";
import RecipeForm from "@/components/recipe/RecipeForm";
import type { RecipeDetail } from "@/types/recipe";

export default function EditRecipePage() {
  const { id } = useParams();
  return <Editor key={id} id={id ?? ""} />;
}

function Editor({ id }: { id: string }) {
  const [recipe, setRecipe] = useState<RecipeDetail | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    getRecipe(id).then(data => { if (active) setRecipe(data); })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : "Couldn't load the recipe."); });
    return () => { active = false; };
  }, [id]);
  if (recipe) return <RecipeForm draft={recipe} editId={recipe.id} />;
  return <main className="px-5 pb-28 pt-16 text-sm">
    {error ? <p role="alert">{error} <Link to="/meals" className="font-medium underline">Back to meals</Link></p> : <p role="status" className="text-stone-500 dark:text-stone-400">Loading recipe…</p>}
  </main>;
}
