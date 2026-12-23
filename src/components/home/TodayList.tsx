import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Check, ChevronDown, Package, ShieldCheck, Trash } from "lucide-react";
import { completeChore, getChores, restoreChore } from "@/api/chores";
import { completeMaintenance, euro, getExpenses, getMaintenance, localDate, saveExpense } from "@/api/household";
import { getPantry } from "@/api/pantry";
import { eventCoversDate, getCalendarEventDateKey } from "@/lib/calendarEvents";
import { formatDay } from "@/lib/dates";
import { getEventTime } from "@/lib/homeDashboard";
import { getTodayItems, type HouseRecords, type TodayItem } from "@/lib/todayItems";
import { wasteSchedule, wasteTypes } from "@/lib/wasteSchedule";
import type { CalendarEvent } from "@/types/calendar";

type Done = { text: string; undo?: () => Promise<unknown> };
const blank: HouseRecords = { maintenance: [], expenses: [], pantry: [], chores: [] };
const sources = ["maintenance", "bills", "pantry", "chores"];
const row = "flex min-h-14 min-w-0 items-center gap-2 py-1.5";
const slot = "flex h-11 w-11 shrink-0 items-center justify-center text-emerald-800 dark:text-emerald-300";
const quiet = "text-stone-500 dark:text-stone-400";
const actionName = { chore: "Complete ", bill: "Mark as paid: ", maintenance: "Mark as done: " };
const canTick = (kind: TodayItem["kind"]): kind is keyof typeof actionName => kind in actionName;

export default function TodayList({ events, calendarLoading, calendarError }: { events: CalendarEvent[]; calendarLoading: boolean; calendarError: boolean }) {
  const [data, setData] = useState(blank);
  const [failed, setFailed] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [showSoon, setShowSoon] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Done | null>(null);

  const refresh = useCallback(async () => {
    const results = await Promise.allSettled([getMaintenance(), getExpenses(), getPantry(), getChores()] as const);
    const [maintenance, expenses, pantry, chores] = results;
    // Keep what was already on screen for anything that could not be refreshed.
    setData(old => ({
      maintenance: maintenance.status === "fulfilled" ? maintenance.value : old.maintenance,
      expenses: expenses.status === "fulfilled" ? expenses.value : old.expenses,
      pantry: pantry.status === "fulfilled" ? pantry.value.items : old.pantry,
      chores: chores.status === "fulfilled" ? chores.value : old.chores,
    }));
    setFailed(results.flatMap((result, index) => result.status === "rejected" ? [sources[index]] : []));
    setLoading(false);
  }, []);
  useEffect(() => {
    void refresh();
    const update = () => { if (!document.hidden) void refresh(); };
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => { window.removeEventListener("focus", update); document.removeEventListener("visibilitychange", update); };
  }, [refresh]);

  const today = localDate();
  const { now, soon } = getTodayItems(data, today, euro);
  const todaysEvents = events.filter(event => eventCoversDate(event, today));
  const wasteKind = wasteSchedule[new Date().getDay()];
  const waste = wasteKind ? wasteTypes[wasteKind] : undefined;
  const visible = showAll ? now : now.slice(0, 5);

  /** Saves a change, refreshes the list and then says what happened. */
  async function change(key: string, work: () => Promise<Done | null>) {
    if (busy) return;
    setBusy(key); setError(""); setDone(null);
    try { const result = await work(); await refresh(); setDone(result); }
    catch { setError("That didn't go through. Check the item before trying again."); await refresh(); }
    finally { setBusy(null); }
  }

  function tick(item: TodayItem) {
    if (item.kind === "chore") void change(item.key, async () => {
      const chore = await completeChore(item.id);
      // A repeating chore has already moved to its next date, so there is nothing to restore.
      return chore.recurrence === "None" ? { text: item.title + " is done.", undo: () => restoreChore(item.id) }
        : { text: `${item.title} is done.${chore.dueDate ? ` Next: ${formatDay(chore.dueDate)}.` : ""}` };
    });
    else if (item.kind === "bill") {
      const bill = data.expenses.find(entry => entry.id === item.id)!;
      void change(item.key, async () => {
        await saveExpense({ ...bill, paidDate: today }, bill.id);
        return { text: item.title + " is marked as paid.", undo: () => saveExpense({ ...bill, paidDate: null }, bill.id) };
      });
    } else if (window.confirm(`Mark "${item.title}" as done today?`)) void change(item.key, async () => {
      const task = await completeMaintenance(item.id, today, null);
      return { text: `${item.title} is done.${task.dueDate ? ` Next: ${formatDay(task.dueDate)}.` : ""}` };
    });
  }

  function renderItem(item: TodayItem) {
    const Icon = item.kind === "warranty" ? ShieldCheck : Package;
    return <li key={item.key} className={row}>
      {canTick(item.kind)
        ? <button type="button" disabled={busy !== null} aria-label={actionName[item.kind] + item.title} onClick={() => tick(item)} className={slot + " group rounded-full disabled:opacity-50"}>
          <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-stone-400 text-transparent transition group-hover:border-emerald-700 group-hover:text-emerald-700 group-focus-visible:text-emerald-700 dark:border-stone-500 dark:group-hover:border-emerald-400 dark:group-hover:text-emerald-400"><Check size={14} strokeWidth={3} /></span></button>
        : <span aria-hidden="true" className={slot}><Icon size={20} /></span>}
      <Link to={item.to} className="flex min-w-0 flex-1 items-center gap-3 py-1">
        <span className="min-w-0 flex-1"><span className="block break-words text-sm font-medium">{item.title}</span><span className={"block break-words text-xs " + quiet}>{item.detail}</span></span>
        <span className={"max-w-[40%] shrink-0 text-right text-xs " + (item.late ? "font-medium text-red-700 dark:text-red-300" : item.due === today ? "font-medium text-amber-700 dark:text-amber-300" : quiet)}>{item.status}</span>
      </Link>
    </li>;
  }

  const ready = !loading && !calendarLoading;
  return <section className="nook-panel rounded-3xl px-4 pb-2 pt-3 sm:px-5">
    <div className="flex min-h-11 items-center justify-between gap-2"><h2 className="text-lg font-semibold">Today</h2>
      <span className={"text-sm " + quiet}>{loading ? "Checking…" : now.length ? now.length + " to do" : ""}</span></div>
    {(failed.length > 0 || calendarError) && <p role="status" className="mb-1 text-xs text-amber-700 dark:text-amber-300">Couldn't refresh {[...failed, ...(calendarError ? ["calendar"] : [])].join(", ")}. <button type="button" className="min-h-8 underline" onClick={() => void refresh()}>Try again</button></p>}
    {error && <p role="alert" className="mb-1 text-sm text-red-700 dark:text-red-300">{error}</p>}
    <div aria-live="polite">{done && <p className="mb-1 flex items-center justify-between gap-3 rounded-2xl bg-emerald-50 px-3 text-sm text-emerald-900 dark:bg-emerald-400/10 dark:text-emerald-200"><span className="py-2.5">{done.text}</span>
      {done.undo && <button type="button" disabled={busy !== null} className="min-h-11 shrink-0 font-medium underline underline-offset-4" onClick={() => { const undo = done.undo!; void change("undo", async () => { await undo(); return null; }); }}>Undo</button>}</p>}</div>
    <ul className="divide-y divide-stone-100 dark:divide-white/10">
      {visible.map(renderItem)}
      {todaysEvents.map(event => <li key={event.id + event.start} className={row}><span aria-hidden="true" className={slot}><CalendarDays size={20} /></span>
        <Link to="/plans" className="flex min-w-0 flex-1 items-center gap-3 py-1"><span className="min-w-0 flex-1 break-words text-sm font-medium">{event.title}</span>
          <span className={"shrink-0 text-xs " + quiet}>{event.allDay || getCalendarEventDateKey(event) !== today ? "All day" : getEventTime(event)}</span></Link></li>)}
      {waste && <li className={row}><span aria-hidden="true" className={slot}><Trash size={20} /></span><span className="min-w-0 flex-1 text-sm font-medium">{waste.label}</span>
        <span aria-hidden="true" className={"mr-1 h-4 w-4 shrink-0 rounded-full border border-stone-400 " + waste.color} /></li>}
    </ul>
    {ready && !now.length && !failed.length && <p className={"py-2 text-sm " + quiet}>Nothing left to do today.</p>}
    <div className="flex flex-wrap gap-x-6">
      {now.length > 5 && <button type="button" className="min-h-11 text-sm font-medium text-emerald-800 dark:text-emerald-300" onClick={() => setShowAll(value => !value)}>{showAll ? "Show fewer" : `Show all ${now.length}`}</button>}
      {soon.length > 0 && <button type="button" aria-expanded={showSoon} className="flex min-h-11 items-center gap-1 text-sm font-medium text-emerald-800 dark:text-emerald-300" onClick={() => setShowSoon(value => !value)}>
        Coming up ({soon.length}) <ChevronDown size={16} aria-hidden="true" className={showSoon ? "rotate-180" : ""} /></button>}
    </div>
    {showSoon && <ul aria-label="Coming up" className="divide-y divide-stone-100 border-t border-stone-100 dark:divide-white/10 dark:border-white/10">{soon.map(renderItem)}</ul>}
  </section>;
}
