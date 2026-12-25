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
            className={`inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${active
              ? "bg-emerald-900 text-white"
              : "bg-fill text-stone-800 dark:text-stone-200"}`}>
            {label}
            <span aria-hidden="true" className={`text-xs tabular-nums ${active
              ? "text-white"
              : "text-stone-500 dark:text-stone-400"}`}>{count}</span>
          </button>
        );
      })}
    </div>
  );
}
