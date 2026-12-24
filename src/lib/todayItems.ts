import type { HouseholdExpense, MaintenanceTask } from "@/api/household";
import type { Chore } from "@/types/chore";
import type { PantryItem } from "@/types/pantry";
import { formatDay } from "./dates.ts";

export type TodayItem = {
  key: string; kind: "chore" | "bill" | "maintenance" | "food" | "stock" | "warranty"; id: number;
  title: string; detail: string; to: string; due: string; status: string; late: boolean;
};
export type HouseRecords = { maintenance: MaintenanceTask[]; expenses: HouseholdExpense[]; pantry: PantryItem[]; chores: Chore[] };

const dayNumber = (key: string) => Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10))) / 86400000;
const keyOf = (day: number) => new Date(day * 86400000).toISOString().slice(0, 10);

export function dueStatus(due: string, today: string) {
  const late = dayNumber(today) - dayNumber(due);
  return late === 0 ? "Today" : late === 1 ? "1 day late" : late > 1 ? late + " days late" : late === -1 ? "Tomorrow" : formatDay(due, new Date(today + "T12:00:00"));
}

/** Splits the household records into what is due by today and what comes in the next week. */
export function getTodayItems(records: HouseRecords, today: string, euro: (value: number) => string) {
  const horizon = keyOf(dayNumber(today) + 7), warrantyHorizon = keyOf(dayNumber(today) + 30);
  const items: TodayItem[] = [];
  const add = (item: Omit<TodayItem, "status" | "late"> & { status?: string }) =>
    items.push({ ...item, status: item.status ?? dueStatus(item.due, today), late: item.due < today });

  for (const chore of records.chores) if (!chore.isCompleted && chore.dueDate && chore.dueDate <= horizon)
    add({ key: "c" + chore.id, kind: "chore", id: chore.id, title: chore.title, detail: chore.assignedTo ?? "Anyone", to: "/us", due: chore.dueDate });
  for (const bill of records.expenses) if (!bill.paidDate && bill.dueDate && bill.dueDate <= horizon)
    add({ key: "e" + bill.id, kind: "bill", id: bill.id, title: bill.description, detail: euro(bill.amount) + " bill", to: "/finances", due: bill.dueDate });
  for (const task of records.maintenance) {
    if (task.dueDate && task.dueDate <= horizon)
      add({ key: "m" + task.id, kind: "maintenance", id: task.id, title: task.title, detail: task.asset, to: "/maintenance", due: task.dueDate });
    if (task.warrantyUntil && task.warrantyUntil >= today && task.warrantyUntil <= warrantyHorizon)
      add({ key: "w" + task.id, kind: "warranty", id: task.id, title: task.asset + " warranty ends", detail: task.title, to: "/maintenance", due: task.warrantyUntil });
  }
  for (const food of records.pantry) {
    if (food.expiryDate && food.expiryDate <= horizon && food.quantity !== 0)
      add({ key: "p" + food.id, kind: "food", id: food.id, title: food.name, to: "/pantry", due: food.expiryDate,
        detail: [food.storageLocation, food.quantity === null ? "" : [food.quantity, food.unit].filter(Boolean).join(" ")].filter(Boolean).join(" · "),
        status: food.expiryDate < today ? "Expired" : food.expiryDate === today ? "Use today" : "Use by " + formatDay(food.expiryDate, new Date(today + "T12:00:00")) });
    else if (food.isLowStock)
      add({ key: "l" + food.id, kind: "stock", id: food.id, title: food.name, detail: food.storageLocation, to: "/pantry", due: horizon, status: "Running low" });
  }
  items.sort((a, b) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title));
  const now = (item: TodayItem) => item.due <= today && item.kind !== "stock" && item.kind !== "warranty";
  return { now: items.filter(now), soon: items.filter(item => !now(item)) };
}
