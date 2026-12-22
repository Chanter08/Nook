import { useState } from "react";
import { Bell, UserRound } from "lucide-react";
import ServerStatusIndicator from "@/components/home/ServerStatusIndicator";
import HomeGreeting from "@/components/home/HomeGreeting";
import SmartHomeSummary from "@/components/smartHome/SmartHomeSummary";
import WeekOverview from "@/components/home/WeekOverview";
import ThemeToggle from "@/components/ThemeToggle";
import HomeAttention from "@/components/home/HomeAttention";
import HomeQuickActions from "@/components/home/HomeQuickActions";
import NextMealCard from "@/components/home/NextMealCard";
import ShoppingPreviewModal from "@/components/home/ShoppingPreviewModal";
import UpcomingEvents from "@/components/home/UpcomingEvents";
import WeeklyMealPlan from "@/components/home/WeeklyMealPlan";
import { useCalendarEvents } from "@/hooks/useCalendarEvents";
import { useMealPlan } from "@/hooks/useMealPlan";
import { useShoppingList } from "@/hooks/useShoppingList";
import { getNextMeals, getPlanStart } from "@/lib/homeDashboard";
import { useNavigate } from "react-router-dom";

function HomePage() {
  const [shoppingOpen, setShoppingOpen] = useState(false);
  const [planStart,setPlanStart] = useState(getPlanStart);
  const todayStart = getPlanStart();
  const viewingOtherWeek = planStart.toDateString() !== todayStart.toDateString();
  const currentPlan = useMealPlan(todayStart, viewingOtherWeek);

  const {
    events,
    loading: calendarLoading,
    error: calendarError,
  } = useCalendarEvents();

  const {
    meals,
    loading: mealPlanLoading,
    error: mealPlanError,
    actionError: mealPlanActionError,
    removingIds,
    movingIds,
    moveError,
    moveMeal,
    refresh: refreshMealPlan,
    removeMeal,
  } = useMealPlan(planStart);

  const {
    shoppingList,
    offline: shoppingOffline, pendingCount: shoppingPending, savedAt: shoppingSavedAt,
    loading: shoppingLoading,
    error: shoppingError,
    actionError: shoppingActionError,
    completingIds,
    refresh: refreshShopping,
    completeItem,
    clearActionError,
  } = useShoppingList();

  const livePlan = viewingOtherWeek ? currentPlan : { meals, loading: mealPlanLoading, error: mealPlanError };
  const nextMeals = getNextMeals(livePlan.meals);

  const navigate = useNavigate();

  function openShoppingList() {
    setShoppingOpen(true);
    clearActionError();
    void refreshShopping();
  }

  return (
    <main className="nook-home mx-auto flex min-h-dvh w-full max-w-5xl lg:max-w-none flex-col px-4 pb-32 pt-5 sm:px-6 lg:px-8 sm:pt-8">
      <header className="mb-5 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5" aria-label="Nook">
          <img src="/nook-mark.svg" alt="" className="h-8 w-8 shrink-0 dark:hidden" />
          <img src="/nook-mark-dark.svg" alt="" className="hidden h-8 w-8 shrink-0 dark:block" />
          <span className="font-serif text-3xl tracking-tight text-emerald-950 dark:text-emerald-100">Nook</span>
          <ServerStatusIndicator />
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <ThemeToggle />
          <button type="button" aria-label="Notification settings" onClick={() => navigate("/us#notifications")}
            className="nook-header-action"><Bell size={20} /></button>
          <button type="button" aria-label="Profile" onClick={() => navigate("/us")}
            className="nook-header-action"><UserRound size={20} /></button>
        </div>
      </header>

      <HomeGreeting />
      <HomeQuickActions shoppingList={shoppingList} shoppingLoading={shoppingLoading} onShoppingOpen={openShoppingList} />

      <div className="mt-5 grid min-w-0 grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <HomeAttention events={events} calendarLoading={calendarLoading} calendarError={calendarError} />
        <div className="grid min-w-0 gap-4">
          <SmartHomeSummary />
          <NextMealCard meals={nextMeals} loading={livePlan.loading} error={livePlan.error} />
          <WeekOverview meals={livePlan.meals} start={todayStart} loading={livePlan.loading} error={livePlan.error} onOpen={() => {
            if (viewingOtherWeek) setPlanStart(todayStart);
            document.getElementById("meal-plan")?.scrollIntoView({ behavior: "smooth" });
          }} />
          <UpcomingEvents
        events={events}
        loading={calendarLoading}
        error={calendarError}
      />
        </div>
      </div>

      <div className="min-w-0">
        <WeeklyMealPlan
        startDate={planStart}
        onWeekChange={setPlanStart}
        onAutoSaved={async start => {
          const date = new Date(start + "T00:00:00");
          if (date.toDateString() === planStart.toDateString()) await refreshMealPlan();
          else setPlanStart(date);
          if (viewingOtherWeek) await currentPlan.refresh();
        }}
        meals={meals}
        events={events}
        loading={mealPlanLoading}
        error={mealPlanError}
        actionError={mealPlanActionError}
        onRefresh={refreshMealPlan}
        onRemove={removeMeal}
        removingIds={removingIds}
        movingIds={movingIds}
        moveError={moveError}
        onMove={moveMeal}
      />
      </div>

      <ShoppingPreviewModal
        offline={shoppingOffline} pendingCount={shoppingPending} savedAt={shoppingSavedAt}
        open={shoppingOpen}
        loading={shoppingLoading}
        error={shoppingError}
        actionError={shoppingActionError}
        shoppingList={shoppingList}
        completingItems={completingIds}
        onClose={() => setShoppingOpen(false)}
        onRetry={() => void refreshShopping()}
        onComplete={(itemId) => void completeItem(itemId)}
      />
    </main>
  );
}

export default HomePage;