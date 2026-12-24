import { Bell, ChevronRight, ShoppingCart, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import ThemeToggle from "@/components/ThemeToggle";
import HomeGreeting from "@/components/home/HomeGreeting";
import NextDays from "@/components/home/NextDays";
import NextMeal from "@/components/home/NextMeal";
import ServerStatusIndicator from "@/components/home/ServerStatusIndicator";
import TodayList from "@/components/home/TodayList";
import SmartHomeSummary from "@/components/smartHome/SmartHomeSummary";
import { useCalendarEvents } from "@/hooks/useCalendarEvents";
import { useMealPlan } from "@/hooks/useMealPlan";
import { useShoppingList } from "@/hooks/useShoppingList";
import { getNextMeals, getPlanStart } from "@/lib/homeDashboard";

export default function HomePage() {
  const calendar = useCalendarEvents();
  const plan = useMealPlan(getPlanStart());
  // Also keeps sending shopping changes made offline while Home is open.
  const shopping = useShoppingList();
  const count = shopping.shoppingList?.itemCount;

  return (
    <main className="nook-home mx-auto flex min-h-dvh w-full flex-col px-4 pb-32 pt-5 sm:px-6 sm:pt-8 lg:px-8">
      <header className="mb-4 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5" aria-label="Nook">
          <img src="/nook-mark.svg" alt="" className="h-8 w-8 shrink-0 dark:hidden" />
          <img src="/nook-mark-dark.svg" alt="" className="hidden h-8 w-8 shrink-0 dark:block" />
          <span className="font-serif text-3xl tracking-tight text-emerald-950 dark:text-emerald-100">Nook</span>
          <ServerStatusIndicator />
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <ThemeToggle />
          <Link to="/us#notifications" aria-label="Notification settings" className="nook-header-action"><Bell size={20} /></Link>
          <Link to="/us" aria-label="Chores and household" className="nook-header-action"><UserRound size={20} /></Link>
        </div>
      </header>

      <HomeGreeting />

      {/* One column on phones, in reading order. Two columns once there is room. */}
      <div className="mt-4 flex min-w-0 flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5">
        <div className="contents min-w-0 flex-col gap-4 lg:flex lg:gap-5">
          <div className="order-1 min-w-0"><NextMeal meals={getNextMeals(plan.meals)} loading={plan.loading} error={plan.error} /></div>
          <div className="order-3 min-w-0"><NextDays events={calendar.events} meals={plan.meals} calendarLoading={calendar.loading} calendarError={calendar.error}
            mealsLoading={plan.loading} mealsError={plan.error} /></div>
        </div>
        <div className="contents min-w-0 flex-col gap-4 lg:flex lg:gap-5">
          <div className="order-2 min-w-0"><TodayList events={calendar.events} calendarLoading={calendar.loading} calendarError={calendar.error} /></div>
          <div className="order-4 grid min-w-0 gap-3 sm:grid-cols-2">
            <Link to="/shopping" className="nook-panel flex min-w-0 items-center gap-3 rounded-3xl p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200"><ShoppingCart size={22} /></span>
              <span className="min-w-0 flex-1"><span className="block font-semibold">Shopping</span>
                <span className="block text-xs text-stone-500 dark:text-stone-400">{count === undefined ? shopping.loading ? "Loading…" : "Open the list" : count === 0 ? "Nothing to buy" : `${count} ${count === 1 ? "thing" : "things"} to buy`}</span></span>
              <ChevronRight size={19} className="shrink-0 text-emerald-800 dark:text-emerald-300" />
            </Link>
            <SmartHomeSummary />
          </div>
        </div>
      </div>
    </main>
  );
}
