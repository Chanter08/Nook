import { useEffect, useRef, type ReactNode } from "react";
import type { RecipeCategoryOption } from "@/lib/recipeFilters";

interface RecipeCategoryTabsProps {
  options: RecipeCategoryOption[];
  selected: string;
  onChange: (value: string) => void;
  children?: ReactNode;
}

export default function RecipeCategoryTabs({ options, selected, onChange, children }: RecipeCategoryTabsProps) {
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
      className="-mx-4 my-3 flex items-center gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
      {children}
      {options.map(({ value, count }) => {
        const active = value === selected;
        const label = value === "All" ? "All" : value;
        return (
          <button key={value} ref={active ? activeRef : undefined} type="button"
            aria-pressed={active} aria-label={`${value === "All" ? "All recipes" : label}, ${count} ${count === 1 ? "recipe" : "recipes"}`}
            onClick={() => onChange(value)}
            className={`inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-3.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${active
              ? "border-emerald-900 bg-emerald-900 text-white dark:border-emerald-600 dark:bg-emerald-700"
              : "border-stone-200 bg-white text-stone-700 hover:border-emerald-400 hover:text-emerald-800 dark:border-white/[0.09] dark:bg-white/[0.045] dark:text-stone-200 dark:hover:border-emerald-500 dark:hover:text-emerald-300"}`}>
            {label}
            <span aria-hidden="true" className={`rounded-full px-1.5 py-0.5 text-xs tabular-nums ${active
              ? "bg-black/20 text-white"
              : "bg-stone-100 text-stone-500 dark:bg-white/10 dark:text-stone-300"}`}>{count}</span>
          </button>
        );
      })}
    </div>
  );
}
