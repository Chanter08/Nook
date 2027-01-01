import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, showDay } from "@/lib/fitness";

export default function DayPicker({ day, today, note, onChange }: { /** Shown after the date, such as the session. */ note?: string; day: string; today: string; onChange: (day: string) => void }) {
  return <div className="mb-3 flex items-center gap-2">
    <h2 className="min-w-0 flex-1 text-xl font-semibold" aria-live="polite">{day === today ? "Today" : showDay(day, { weekday: "long" })}
      <span className="ml-2 whitespace-nowrap text-[15px] font-normal text-stone-500 dark:text-stone-400">{showDay(day, day === today ? undefined : { day: "numeric", month: "short" })}</span>{note && <span className="text-[15px] font-normal text-stone-500 dark:text-stone-400"> · {note}</span>}</h2>
    {day !== today && <button type="button" onClick={() => onChange(today)} className="nook-fill min-h-11 rounded-full px-4 text-sm font-medium">Today</button>}
    <button type="button" aria-label="Previous day" onClick={() => onChange(addDays(day, -1))} className="nook-header-action"><ChevronLeft size={21} /></button>
    <button type="button" aria-label="Next day" disabled={day >= today} onClick={() => onChange(addDays(day, 1))} className="nook-header-action disabled:opacity-40"><ChevronRight size={21} /></button>
  </div>;
}
