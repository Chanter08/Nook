import { CheckSquare, ShoppingBasket, Utensils, CalendarDays } from "lucide-react";
import { Link } from "react-router-dom";
import type { ShoppingListResponse } from "@/types/shopping";

interface HomeQuickActionsProps {
  shoppingList: ShoppingListResponse | null;
  shoppingLoading: boolean;
  onShoppingOpen: () => void;
}

const tile = "nook-action-tile group flex min-w-0 min-h-24 flex-col items-center justify-center gap-2 rounded-2xl px-1.5 py-3 text-center transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-emerald-600 sm:min-h-28";
const iconClass = "text-emerald-800 dark:text-emerald-300";
function HomeQuickActions({ shoppingList, shoppingLoading, onShoppingOpen }: HomeQuickActionsProps) {
  return (
    <section aria-label="Quick actions" className="mt-5 grid grid-cols-4 gap-2 sm:gap-3">
      <Link to="/us" className={tile}><CheckSquare size={23} className={iconClass} /><span className="text-xs font-semibold sm:text-sm">Chores</span><span className="text-[10px] text-stone-500 dark:text-stone-400">To do</span></Link>
      <Link to="/plans" className={tile}><CalendarDays size={23} className={iconClass} /><span className="text-xs font-semibold sm:text-sm">Plans</span><span className="text-[10px] text-stone-500 dark:text-stone-400">Calendar</span></Link>
      <button type="button" onClick={onShoppingOpen} className={tile}><ShoppingBasket size={23} className={iconClass} /><span className="text-xs font-semibold sm:text-sm">Shopping</span><span className="text-[10px] text-stone-500 dark:text-stone-400">{shoppingLoading && !shoppingList ? "Loading" : shoppingList ? shoppingList.itemCount + (shoppingList.itemCount === 1 ? " item" : " items") : "View list"}</span></button>
      <Link to="/meals" className={tile}><Utensils size={23} className={iconClass} /><span className="text-xs font-semibold sm:text-sm">Meals</span><span className="text-[10px] text-stone-500 dark:text-stone-400">Recipes</span></Link>
    </section>
  );
}

export default HomeQuickActions;
