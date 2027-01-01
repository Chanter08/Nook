import type { CalendarEvent } from "@/types/calendar";
import type { PlannedMeal } from "@/types/mealPlan";

export interface WeeklyMealPlanProps {
  /** The automatic planner above the days is open. */
  planning: boolean;
  startDate: Date;
  onWeekChange: (date: Date) => void;
  onAutoSaved: (start: string) => Promise<void>;
  meals: PlannedMeal[];
  events: CalendarEvent[];
  loading: boolean;
  error: boolean;
  actionError: string | null;
  onRefresh: () => Promise<void>;
  onRemove: (id: number) => Promise<void>;
  removingIds: number[];
  movingIds: number[];
  onMove: (id: number, date: string) => Promise<boolean>;
  moveError: string | null;
}
