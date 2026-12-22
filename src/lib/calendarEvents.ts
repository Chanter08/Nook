import type { CalendarEvent } from "@/types/calendar";

export type MealPlanningEventKind = "duty" | "leave" | "event";

function localDateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function getCalendarEventDateKey(event: CalendarEvent) {
  if (event.allDay) {
    return event.start.slice(0, 10);
  }

  return localDateKey(new Date(event.start));
}

export function getMealPlanningEventKind(
  event: CalendarEvent,
): MealPlanningEventKind {
  const title = event.title.trim().toLowerCase();

  if (/\bduty\b/.test(title)) return "duty";
  if (/\bleave\b/.test(title)) return "leave";

  return "event";
}

export function isDutyEvent(event: CalendarEvent) {
  return getMealPlanningEventKind(event) === "duty";
}

export function isLeaveEvent(event: CalendarEvent) {
  return getMealPlanningEventKind(event) === "leave";
}

function nextDateKey(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return localDateKey(new Date(year, month - 1, day + 1));
}

/** Last calendar day an event belongs to. All-day events end on an exclusive date. */
export function getCalendarEventLastDateKey(event: CalendarEvent) {
  const first = getCalendarEventDateKey(event);
  if (event.allDay) {
    let last = first;
    const end = event.end.slice(0, 10);
    while (nextDateKey(last) < end) last = nextDateKey(last);
    return last;
  }
  // A night shift ending in the morning belongs to the day it started. A later day only
  // counts when the event fills at least half of it.
  const end = new Date(event.end);
  if (Number.isNaN(end.getTime())) return first;
  const endKey = localDateKey(end);
  if (endKey <= first) return first;
  if (end.getHours() >= 12) return endKey;
  const previous = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1);
  const previousKey = localDateKey(previous);
  return previousKey > first ? previousKey : first;
}

export function eventCoversDate(event: CalendarEvent, dateKey: string) {
  return getCalendarEventDateKey(event) <= dateKey && dateKey <= getCalendarEventLastDateKey(event);
}

/** "until Fri 25 Dec" for events lasting more than one day. */
export function getEventUntil(event: CalendarEvent) {
  const last = getCalendarEventLastDateKey(event);
  if (last === getCalendarEventDateKey(event)) return null;
  return "until " + new Date(last + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}
