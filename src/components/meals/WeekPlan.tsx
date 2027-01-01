import { useState } from "react";
import WeeklyMealPlan from "@/components/home/WeeklyMealPlan";
import { useCalendarEvents } from "@/hooks/useCalendarEvents";
import { useMealPlan } from "@/hooks/useMealPlan";
import { getPlanStart } from "@/lib/homeDashboard";

export default function WeekPlan({ planning }: { planning: boolean }) {
  const [start, setStart] = useState(getPlanStart);
  const { events } = useCalendarEvents();
  const { meals, loading, error, actionError, removingIds, movingIds, moveError, moveMeal, refresh, removeMeal } = useMealPlan(start);
  return <WeeklyMealPlan planning={planning} startDate={start} onWeekChange={setStart}
    onAutoSaved={async saved => {
      const date = new Date(saved + "T00:00:00");
      if (date.toDateString() === start.toDateString()) await refresh();
      else setStart(date);
    }}
    meals={meals} events={events} loading={loading} error={error} actionError={actionError} onRefresh={refresh} onRemove={removeMeal}
    removingIds={removingIds} movingIds={movingIds} moveError={moveError} onMove={moveMeal} />;
}
