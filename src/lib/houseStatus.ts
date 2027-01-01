import type { HouseholdExpense, MaintenanceTask } from "@/api/household";
import type { Chore } from "@/types/chore";

export type Status = { text: string; late: boolean };
const counted = (late: number, open: number, noun: string): Status | undefined =>
  late ? { text: `${late} late`, late: true } : open ? { text: `${open} ${noun}`, late: false } : undefined;

/** The few words beside each row on House. Nothing to do means no words. */
export function choreStatus(chores: Chore[], today: string) {
  const open = chores.filter(chore => !chore.isCompleted);
  return counted(open.filter(chore => chore.dueDate !== null && chore.dueDate < today).length, open.length, "to do");
}
export function billStatus(expenses: HouseholdExpense[], today: string) {
  const unpaid = expenses.filter(expense => !expense.paidDate);
  return counted(unpaid.filter(expense => expense.dueDate !== null && expense.dueDate < today).length, unpaid.length, "to pay");
}
export function maintenanceStatus(tasks: MaintenanceTask[], today: string) {
  const late = tasks.filter(task => task.dueDate !== null && task.dueDate < today).length;
  return counted(late, tasks.filter(task => task.dueDate === today).length, "due today");
}
