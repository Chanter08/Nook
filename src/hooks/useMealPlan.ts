import { useCallback, useEffect, useRef, useState } from "react";
import { deleteMealPlanEntry, getMealPlan, moveMealPlanEntry } from "@/api/mealPlan";
import type { PlannedMeal } from "@/types/mealPlan";

function getDateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

export function useMealPlan(startDate: Date, enabled = true) {
  const [meals, setMeals] = useState<PlannedMeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [removingIds, setRemovingIds] = useState<number[]>([]);
  const [movingIds, setMovingIds] = useState<number[]>([]);
  const [moveError, setMoveError] = useState<string | null>(null);
  const startKey = getDateKey(startDate);

  const latestRequest = useRef(0);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    // Paging quickly through weeks can return out of order; only the newest answer counts.
    const request = ++latestRequest.current;
    try {
      setError(false);
      const data = await getMealPlan(startKey);
      if (request === latestRequest.current) setMeals(data);
    } catch (error) {
      console.error("Meal plan error:", error);
      if (request === latestRequest.current) setError(true);
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [startKey, enabled]);

  useEffect(() => {
    if (enabled) { setLoading(true); void refresh(); }
  }, [refresh, enabled]);

  async function removeMeal(id: number) {
    if (removingIds.includes(id)) return;

    try {
      setActionError(null);
      setRemovingIds((current) => [...current, id]);

      await deleteMealPlanEntry(id);

      setMeals((current) => current.filter((meal) => meal.id !== id));
    } catch (error) {
      console.error("Remove meal error:", error);
      setActionError("Couldn't remove that meal.");
    } finally {
      setRemovingIds((current) => current.filter((mealId) => mealId !== id));
    }
  }

  async function moveMeal(id: number, date: string): Promise<boolean> {
    const meal = meals.find((entry) => entry.id === id);
    if (!meal || meal.date === date || movingIds.includes(id)) return false;

    setMoveError(null);
    setMovingIds((current) => [...current, id]);
    try {
      await moveMealPlanEntry(id, date);
      setMeals((current) => current.map((entry) =>
        entry.id === id ? { ...entry, date } : entry,
      ));
      return true;
    } catch (error) {
      console.error("Move meal error:", error);
      setMoveError(error instanceof Error ? error.message : "Couldn't move that meal.");
      await refresh();
      return false;
    } finally {
      setMovingIds((current) => current.filter((mealId) => mealId !== id));
    }
  }

  return {
    meals,
    loading,
    error,
    actionError,
    removingIds,
    movingIds,
    moveError,
    moveMeal,
    refresh,
    removeMeal
  };
}