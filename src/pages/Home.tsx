import { Settings } from "lucide-react";
import { Link } from "react-router-dom";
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
  // Keeps sending shopping changes made offline while Home is open.
  useShoppingList();

  return (
    <main className="mx-auto flex min-h-dvh w-full flex-col px-4 pb-32 pt-5 sm:px-6 sm:pt-8 lg:px-8">
      <header className="mb-4 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5" aria-label="Nook">
          <img src="/nook-mark.svg" alt="" className="h-8 w-8 shrink-0 dark:hidden" />
          <img src="/nook-mark-dark.svg" alt="" className="hidden h-8 w-8 shrink-0 dark:block" />
          <span className="text-[22px] font-bold tracking-tight">Nook</span>
          <ServerStatusIndicator />
        </div>
        <Link to="/settings" aria-label="Settings" className="nook-header-action"><Settings size={20} /></Link>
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
          <div className="order-4 min-w-0">
            <SmartHomeSummary />
          </div>
        </div>
      </div>
    </main>
  );
}
