import { apiRequest } from "@/api/client";

export interface MaintenanceTask {
  id: number; title: string; asset: string; modelNumber: string | null;
  warrantyUntil: string | null; manualUrl: string | null; notes: string | null;
  dueDate: string | null; intervalDays: number | null; lastCompletedDate: string | null;
}
export interface MaintenanceLog { id: number; maintenanceTaskId: number; completedDate: string; notes: string | null }
export interface HouseholdExpense {
  recurringExpenseId?: number | null; occurrenceMonth?: string | null;
  id: number; description: string; category: string; amount: number; expenseDate: string;
  dueDate: string | null; paidDate: string | null; notes: string | null;
}
export interface UtilityReading {
  id: number; utilityType: "Electricity" | "Water"; meterName: string; reading: number;
  readingDate: string; notes: string | null;
}
export type MaintenanceInput = Omit<MaintenanceTask, "id" | "lastCompletedDate">;
export type ExpenseInput = Omit<HouseholdExpense, "id" | "recurringExpenseId" | "occurrenceMonth">;
export interface RecurringExpense { id: number; description: string; category: string; amount: number; nextDate: string; isActive: boolean }
export type RecurringInput = Omit<RecurringExpense, "id">;
export type ReadingInput = Omit<UtilityReading, "id">;
export function localDate(d = new Date()) {
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
}
export function plusDays(n: number) { const d = new Date(); d.setDate(d.getDate()+n); return localDate(d); }
export const euro = (value: number) => value.toLocaleString("en-MT", {style:"currency",currency:"EUR"});
const base = "/api/household";
export const getMaintenance = () => apiRequest<MaintenanceTask[]>(base+"/maintenance");
export const getExpenses = () => apiRequest<HouseholdExpense[]>(base+"/expenses",{cache:"no-store"});
export const getReadings = () => apiRequest<UtilityReading[]>(base+"/readings");
function save<T>(route: string, value: unknown, id?: number) {
  return apiRequest<T>(base+route+(id ? "/"+id : ""), {method:id ? "PUT" : "POST",body:JSON.stringify(value)});
}
export const saveMaintenance = (value: MaintenanceInput, id?: number) => save<MaintenanceTask>("/maintenance",value,id);
export const saveExpense = (value: ExpenseInput, id?: number) => save<HouseholdExpense>("/expenses",value,id);
export const saveReading = (value: ReadingInput, id?: number) => save<UtilityReading>("/readings",value,id);
export const completeMaintenance = (id: number, completedDate: string, notes: string | null) =>
  apiRequest<MaintenanceTask>(base+"/maintenance/"+id+"/complete",{method:"POST",body:JSON.stringify({completedDate,notes})});
export const getMaintenanceHistory = (id: number) => apiRequest<MaintenanceLog[]>(base+"/maintenance/"+id+"/history");
export const deleteHouseholdItem = (type: "maintenance" | "expenses" | "readings", id: number) =>
  apiRequest<void>(base+"/"+type+"/"+id,{method:"DELETE"});

export const getRecurringExpenses = () => apiRequest<RecurringExpense[]>(base+"/recurring-expenses");
export const saveRecurringExpense = (value: RecurringInput, id?: number) => save<RecurringExpense>("/recurring-expenses",value,id);
