import { useEffect, useRef } from "react";
import type { RecipeCategoryOption } from "@/lib/recipeFilters";

interface RecipeCategoryTabsProps {
  options: RecipeCategoryOption[];
  selected: string;
  onChange: (value: string) => void;
}

export default function RecipeCategoryTabs({ options, selected, onChange }: RecipeCategoryTabsProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);

  // A deep link or returning from a recipe should reveal the selected chip on phones.
  useEffect(() => {
    const list = listRef.current;
    const active = activeRef.current;
    if (!list || !active) return;
    const bounds = list.getBoundingClientRect();
    const card = active.getBoundingClientRect();
    if (card.left < bounds.left) list.scrollLeft += card.left - bounds.left - 4;
    else if (card.right > bounds.right) list.scrollLeft += card.right - bounds.right + 4;
  }, [selected, options]);

  return (
    <div ref={listRef} role="group" aria-label="Recipe categories"
      className="mb-4 flex items-center gap-2 overflow-x-auto px-1 pb-2 sm:flex-wrap sm:overflow-visible">
      {options.map(({ value, count }) => {
        const active = value === selected;
        const label = value === "All" ? "All recipes" : value;
        return (
          <button key={value} ref={active ? activeRef : undefined} type="button"
            aria-pressed={active} aria-label={`${label}, ${count} ${count === 1 ? "recipe" : "recipes"}`}
            onClick={() => onChange(value)}
            className={`inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-3.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${active
              ? "border-emerald-900 bg-emerald-900 text-white dark:border-emerald-600 dark:bg-emerald-700"
              : "border-stone-200 bg-white text-stone-700 hover:border-emerald-400 hover:text-emerald-800 dark:border-white/[0.09] dark:bg-white/[0.045] dark:text-stone-200 dark:hover:border-emerald-500 dark:hover:text-emerald-300"}`}>
            {label}
            <span aria-hidden="true" className={`rounded-full px-1.5 py-0.5 text-xs tabular-nums ${active
              ? "bg-white/15 text-white"
              : "bg-stone-100 text-stone-500 dark:bg-white/10 dark:text-stone-300"}`}>{count}</span>
          </button>
        );
      })}
    </div>
  );
}
