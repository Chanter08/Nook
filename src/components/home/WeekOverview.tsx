import { GradientProgress } from "@/components/ui/GradientProgress";
import { CalendarDays } from "lucide-react";
import type { PlannedMeal } from "@/types/mealPlan";
import { localDate } from "@/api/household";

export default function WeekOverview({meals,start,loading,error,onOpen}:{meals:PlannedMeal[];start:Date;loading:boolean;error:boolean;onOpen:()=>void}){
  const days=Array.from({length:7},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);return d;});
  const scheduled=new Set(meals.map(m=>m.date));
  const planned=days.filter(d=>scheduled.has(localDate(d))).length;
  return <section className="nook-panel rounded-3xl p-5">
    <div className="flex items-start justify-between gap-3">
      <div><h2 className="text-lg font-semibold">This week</h2><p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{days[0].toLocaleDateString("en-GB",{day:"numeric",month:"short"})} – {days[6].toLocaleDateString("en-GB",{day:"numeric",month:"short"})}</p></div>
      <button type="button" onClick={onOpen} className="flex min-h-11 items-center gap-1.5 text-sm font-medium text-emerald-800 dark:text-emerald-300"><CalendarDays size={17}/> Meal plan</button>
    </div>
    {loading?<div className="mt-4 space-y-2"><GradientProgress label="Loading meal plan"/><p className="text-sm text-stone-500 dark:text-stone-400">Loading meal plan…</p></div>:error?<p className="mt-3 text-sm text-stone-500 dark:text-stone-400">Meal plan unavailable.</p>:<>
      <div className="mt-4 flex items-center gap-3">
        <GradientProgress label="Days with meals planned" value={planned} max={7} valueText={planned+" of 7 days"} className="min-w-0 flex-1"/>
        <span className="shrink-0 text-sm font-semibold text-emerald-800 dark:text-emerald-300">{planned}/7 days</span>
      </div>
      <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">Days with at least one meal planned over the next seven days.</p>
    </>}
  </section>;
}
