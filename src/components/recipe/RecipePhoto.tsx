import { useState } from "react";
import { CakeSlice, Coffee, CookingPot, CupSoda, Salad, Soup } from "lucide-react";
import { assetUrl } from "@/api/client";

const tints = [
  "bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300",
  "bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300",
  "bg-rose-100 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300",
  "bg-sky-100 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300",
  "bg-orange-100 text-orange-700 dark:bg-orange-400/15 dark:text-orange-300",
];
const icons: Record<string, typeof Soup> = { Breakfast: Coffee, Lunch: Salad, Dinner: Soup, Dessert: CakeSlice, Baking: CakeSlice, Drink: CupSoda };

/** A recipe's photo or, without one, a soft tile whose colour stays the same for that recipe. */
export default function RecipePhoto({ id, imageUrl, mealType, className }: { id: number; imageUrl: string | null; mealType?: string; className: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  const src = assetUrl(imageUrl);
  if (src && broken !== src) return <img src={src} alt="" loading="lazy" onError={() => setBroken(src)} className={"object-cover " + className} />;
  const Icon = icons[mealType ?? ""] ?? CookingPot;
  return <span aria-hidden="true" className={`flex items-center justify-center ${tints[Math.abs(id) % tints.length]} ${className}`}><Icon size={24} strokeWidth={1.7} /></span>;
}
