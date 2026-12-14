import {
  CalendarDays,
  Home,
  Utensils,
  Package,
  ShoppingCart,
  Sprout,
} from "lucide-react";

import { NavLink } from "react-router-dom";

function BottomNavigation() {
  const navClass = ({ isActive }: { isActive: boolean }) =>
    `group flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-2xl px-0.5 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 ${
      isActive ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300" : "text-stone-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-white/5"
    }`;

  return (
    <nav
      className="
    fixed
    bottom-0
    left-0
    right-0
    z-50
    mx-auto
    flex
    nook-shell-width
    justify-around
    border-t
    border-stone-200
    bg-white/95
    gap-1 px-2
    pb-[calc(env(safe-area-inset-bottom)+0.75rem)]
    pt-2
    backdrop-blur
    transition-colors
    dark:border-stone-800
    dark:bg-stone-900/95
  "
    >
      <NavLink to="/" end className={navClass}>
        <Home size={21} />
        <span className="text-[10px] font-medium sm:text-[11px]">Home</span>
      </NavLink>

      <NavLink to="/meals" className={navClass}>
        <Utensils size={21} />
        <span className="text-[10px] font-medium sm:text-[11px]">Meals</span>
      </NavLink>

      <NavLink to="/plans" className={navClass}>
        <CalendarDays size={21} />
        <span className="text-[10px] font-medium sm:text-[11px]">Plans</span>
      </NavLink>

      <NavLink to="/shopping" className={navClass}>
        <ShoppingCart size={21} />
        <span className="text-[10px] font-medium sm:text-[11px]">Shopping</span>
      </NavLink>

      <NavLink to="/pantry" className={navClass}>
        <Package size={21} />
        <span className="text-[10px] font-medium sm:text-[11px]">Pantry</span>
      </NavLink>

      <NavLink to="/plants" className={navClass}>
        <Sprout size={21} />
        <span className="text-[10px] font-medium sm:text-[11px]">Plants</span>
      </NavLink>
    </nav>
  );
}

export default BottomNavigation;