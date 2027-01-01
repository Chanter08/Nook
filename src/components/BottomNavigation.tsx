import { Dumbbell, Home, LayoutGrid, ShoppingCart, Utensils } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

/** `also` lists the pages that are reached through a tab, so the tab stays lit on them. */
const tabs = [
  { to: "/", label: "Home", Icon: Home, also: [] },
  { to: "/meals", label: "Meals", Icon: Utensils, also: ["/discover"] },
  { to: "/shopping", label: "Shopping", Icon: ShoppingCart, also: ["/pantry"] },
  { to: "/fitness", label: "Fitness", Icon: Dumbbell, also: [] },
  { to: "/house", label: "House", Icon: LayoutGrid, also: ["/us", "/plans", "/finances", "/utilities", "/maintenance", "/plants", "/smart-home"] },
];
const within = (path: string, root: string) => path === root || path.startsWith(root + "/");

/** A bar across the bottom on phones, and a floating bar in the middle on wider screens. */
export default function BottomNavigation() {
  const { pathname } = useLocation();
  return <nav aria-label="Main" className="nook-tabbar fixed inset-x-0 bottom-0 z-50 flex border-t border-line px-1 pb-[max(0.25rem,calc(env(safe-area-inset-bottom)-0.5rem))] pt-1 sm:inset-x-auto sm:bottom-5 sm:left-1/2 sm:-translate-x-1/2 sm:rounded-full sm:border-0 sm:p-1.5 sm:shadow-[0_8px_32px_rgb(0_0_0/.16),0_0_0_.5px_var(--nook-line)]">
    {tabs.map(({ to, label, Icon, also }) => {
      const active = to === "/" ? pathname === "/" : [to, ...also].some(root => within(pathname, root));
      return <Link key={to} to={to} aria-current={pathname === to ? "page" : active ? "true" : undefined} className={
        "flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 focus-visible:outline-2 focus-visible:outline-emerald-600 sm:w-20 sm:flex-none sm:rounded-full " +
        (active ? "text-emerald-700 dark:text-emerald-400 sm:bg-fill sm:text-emerald-800 sm:dark:text-emerald-400" : "text-stone-500 dark:text-stone-400")}>
        <Icon size={23} strokeWidth={1.9} aria-hidden="true" />
        <span className="text-[11px] font-medium leading-tight">{label}</span>
      </Link>;
    })}
  </nav>;
}
