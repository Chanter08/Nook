import { CalendarDays, Dumbbell, Home, Package, ShoppingCart, Sprout, Utensils } from "lucide-react";
import { NavLink } from "react-router-dom";

const tabs = [
  { to: "/", label: "Home", Icon: Home },
  { to: "/meals", label: "Meals", Icon: Utensils },
  { to: "/plans", label: "Plans", Icon: CalendarDays },
  { to: "/shopping", label: "Shopping", Icon: ShoppingCart },
  { to: "/fitness", label: "Fitness", Icon: Dumbbell },
  { to: "/pantry", label: "Pantry", Icon: Package },
  { to: "/plants", label: "Plants", Icon: Sprout },
];

/** A bar across the bottom on phones, and a floating bar in the middle on wider screens. */
export default function BottomNavigation() {
  return <nav aria-label="Main" className="nook-tabbar fixed inset-x-0 bottom-0 z-50 flex border-t border-line px-1 pb-[calc(env(safe-area-inset-bottom)+0.375rem)] pt-1.5 sm:inset-x-auto sm:bottom-5 sm:left-1/2 sm:-translate-x-1/2 sm:rounded-full sm:border-0 sm:p-1.5 sm:shadow-[0_8px_32px_rgb(0_0_0/.16),0_0_0_.5px_var(--nook-line)]">
    {tabs.map(({ to, label, Icon }) => <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) =>
      "flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 focus-visible:outline-2 focus-visible:outline-emerald-600 sm:w-20 sm:flex-none sm:rounded-full " +
      (isActive ? "text-emerald-700 dark:text-emerald-400 sm:bg-fill sm:text-emerald-800 sm:dark:text-emerald-400" : "text-stone-500 dark:text-stone-400")}>
      <Icon size={23} strokeWidth={1.9} aria-hidden="true" />
      <span className="text-[10px] font-medium leading-tight sm:text-[11px]">{label}</span>
    </NavLink>)}
  </nav>;
}
