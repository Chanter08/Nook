import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { generateWeeklyPlan, saveWeeklyPlan, type WeeklyPlanOptions, type WeeklyPlanSlot } from "@/api/mealPlan";
import { localDate } from "@/api/household";
import { assetUrl } from "@/api/client";
import { getCalendarEventDateKey, isDutyEvent } from "@/lib/calendarEvents";
import type { CalendarEvent } from "@/types/calendar";

const types = ["Breakfast", "Lunch", "Dinner", "Snack"];
const field = "mt-1 w-full rounded-xl border border-stone-200 bg-transparent p-2 text-sm dark:border-white/15";
const button = "rounded-xl bg-emerald-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-40";
const secondary = "rounded-xl border border-stone-200 px-3 py-2 text-sm dark:border-white/15 disabled:opacity-40";
const key = (s: WeeklyPlanSlot) => s.date + ":" + s.mealType;
function addDays(date: string, days: number) {
  const d = new Date(date + "T12:00:00"); d.setDate(d.getDate() + days); return localDate(d);
}
const dateLabel = (date: string) => new Date(date + "T12:00:00").toLocaleDateString("en-GB", {weekday:"short",day:"numeric",month:"short"});
const optionalNumber = (value: string) => value === "" ? null : Number(value);

export default function AutoWeeklyPlanner({ events, startDate, onSaved }: {
  events: CalendarEvent[]; startDate: Date; onSaved: (start: string) => Promise<void>;
}) {
  const today = localDate();
  const [open,setOpen] = useState(false);
  const [start,setStart] = useState(() => localDate(startDate) <= today ? addDays(today,1) : localDate(startDate));
  const [mealTypes,setMealTypes] = useState<string[]>(["Dinner"]);
  const [skipDates,setSkipDates] = useState<string[]>([]);
  const [dutyAware,setDutyAware] = useState(true);
  const [dutyMaxMinutes,setDutyMaxMinutes] = useState(30);
  const [maxMissing,setMaxMissing] = useState(5);
  const [assumeStaples,setAssumeStaples] = useState(true);
  const [allowRepeats,setAllowRepeats] = useState(false);
  const [maxMinutes,setMaxMinutes] = useState<number|null>(null);
  const [maxCalories,setMaxCalories] = useState<number|null>(null);
  const [minProtein,setMinProtein] = useState<number|null>(null);
  const [draft,setDraft] = useState<WeeklyPlanSlot[]|null>(null);
  const [draftKey,setDraftKey] = useState("");
  const [selected,setSelected] = useState<string[]>([]);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [success,setSuccess] = useState("");
  const [seed,setSeed] = useState(0);
  const days = start ? Array.from({length:7},(_,i)=>addDays(start,i)) : [];
  const dutyDates = [...new Set(events.filter(isDutyEvent).map(getCalendarEventDateKey))].filter(date=>days.includes(date));
  const options: WeeklyPlanOptions = {start,mealTypes,skipDates,dutyDates:dutyAware?dutyDates:[],maxMissing,assumeStaples,dutyMaxMinutes,maxMinutes,maxCalories,minProtein,allowRepeats,seed};
  const fingerprint = JSON.stringify({...options,seed:0});
  const visible = draftKey===fingerprint ? draft : null;
  const chosen = visible?.filter(s=>s.suggestion&&selected.includes(key(s)))??[];
  const missing = [...new Set(chosen.flatMap(s=>s.suggestion?.missingIngredients??[]))].sort();
  const unknown = [...new Set(chosen.flatMap(s=>s.suggestion?.unverifiedIngredients??[]))].sort();
  const update = () => {setError("");setSuccess("");};
  async function generate() {
    if(busy||!mealTypes.length||!start)return;
    const nextSeed=seed+1;
    setSeed(nextSeed);setBusy(true);setError("");setSuccess("");
    try {
      const result=await generateWeeklyPlan({...options,seed:nextSeed});
      setDraft(result);setDraftKey(fingerprint);
      setSelected(result.filter(s=>s.status==="suggested"&&s.suggestion).map(key));
    } catch(e){setError(e instanceof Error?e.message:"Couldn't generate the week.");}
    finally{setBusy(false);}
  }
  async function save() {
    if(busy||!chosen.length)return;
    setBusy(true);setError("");
    try {
      const result=await saveWeeklyPlan(start,chosen.map(s=>({date:s.date,mealType:s.mealType,recipeId:s.suggestion!.recipeId})));
      setDraft(null);setSelected([]);setSuccess(result.ids.length+" meals saved. Existing meals were kept.");
      await onSaved(start);
    } catch(e){setError(e instanceof Error?e.message:"Couldn't save the week.");}
    finally{setBusy(false);}
  }
  return <section className="mb-4 rounded-2xl border border-emerald-200 p-4 dark:border-emerald-800">
    <button type="button" aria-expanded={open} onClick={()=>setOpen(!open)} className="flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-300"><Sparkles size={20}/> Auto-plan a week</button>
    {success&&<p role="status" className="mt-2 text-sm text-emerald-700 dark:text-emerald-300">{success}</p>}
    {open&&<form onSubmit={e=>{e.preventDefault();void generate();}} className="mt-4 space-y-4">
      <p className="text-sm text-stone-500">Build a seven-day draft from your saved recipes, prioritising food that expires soon and keeping existing meals. Review before saving; pantry stock is not deducted.</p>
      <fieldset disabled={busy} className="space-y-4">
        <label className="block text-sm">Week starting<input type="date" required min={today} max={addDays(today,84)} value={start} onChange={e=>{setStart(e.target.value);setSkipDates([]);update();}} className={field}/></label>
        <div><p className="mb-2 text-sm font-medium">Meals to plan</p><div className="flex flex-wrap gap-2">
          {types.map(t=><button type="button" key={t} aria-pressed={mealTypes.includes(t)} onClick={()=>{setMealTypes(old=>old.includes(t)?old.filter(x=>x!==t):[...old,t]);update();}} className={mealTypes.includes(t)?button:secondary}>{t}</button>)}
        </div></div>
        <div><p className="mb-2 text-sm font-medium">Days to include</p><div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {days.map(date=><button key={date} type="button" aria-pressed={!skipDates.includes(date)} onClick={()=>{setSkipDates(old=>old.includes(date)?old.filter(x=>x!==date):[...old,date]);update();}} className={(skipDates.includes(date)?secondary:button)+" !px-1"}>{dateLabel(date)}{dutyDates.includes(date)&&<span className="block text-[10px]">Duty</span>}</button>)}
        </div></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Maximum missing / unverified ingredients<select value={maxMissing} onChange={e=>{setMaxMissing(Number(e.target.value));update();}} className={field}><option value={0}>None</option><option value={2}>2</option><option value={5}>5</option><option value={100}>Any (shopping is OK)</option></select></label>
          <label className="text-sm">Maximum total cooking time (min)<input type="number" min={5} max={1440} placeholder="No limit" value={maxMinutes??""} onChange={e=>{setMaxMinutes(optionalNumber(e.target.value));update();}} className={field}/></label>
          <label className="text-sm">Max calories per serving<input type="number" min={1} max={10000} placeholder="No limit" value={maxCalories??""} onChange={e=>{setMaxCalories(optionalNumber(e.target.value));update();}} className={field}/></label>
          <label className="text-sm">Min protein per serving (g)<input type="number" min={0} max={500} step="0.1" placeholder="No minimum" value={minProtein??""} onChange={e=>{setMinProtein(optionalNumber(e.target.value));update();}} className={field}/></label>
        </div>
        <p className="text-xs text-stone-500">Nutrition and time filters exclude recipes without those values. Planning uses each recipe's saved serving count.</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={dutyAware} onChange={e=>{setDutyAware(e.target.checked);update();}}/> Prefer quick meals on known duty days</label>
        {dutyAware&&<label className="block text-sm">Duty day maximum time (min)<input type="number" min={5} max={240} required value={dutyMaxMinutes} onChange={e=>{setDutyMaxMinutes(Number(e.target.value));update();}} className={field}/></label>}
        <p className="text-xs text-stone-500">{dutyDates.length?dutyDates.length+" known duty day(s) in this week.":"No known duty days in this week."} Calendar availability depends on the configured calendar's upcoming-event coverage.</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={assumeStaples} onChange={e=>{setAssumeStaples(e.target.checked);update();}}/> Assume untracked water, salt, olive oil and black pepper</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={allowRepeats} onChange={e=>{setAllowRepeats(e.target.checked);update();}}/> Allow repeated recipes when needed</label>
      </fieldset>
      <button type="submit" className={button} disabled={busy||!mealTypes.length||!start||days.every(d=>skipDates.includes(d))}>{busy?"Working…":visible?"Regenerate week":"Generate week"}</button>
      {error&&<p role="alert" className="text-sm text-red-600 dark:text-red-300">{error}</p>}
      {visible&&<div className="space-y-3">
        <div><h3 className="font-semibold">Review your draft</h3><p className="text-xs text-stone-500">{chosen.length} selected · {visible.filter(s=>s.status==="existing").length} already planned · {visible.filter(s=>s.status==="unfilled").length} unfilled. Uncheck any meal to leave it empty.</p></div>
        {days.map(date=><div key={date} className="rounded-2xl border border-stone-200 p-3 dark:border-white/10">
          <h4 className="mb-2 font-semibold">{dateLabel(date)} {dutyDates.includes(date)&&<span className="text-xs text-amber-700 dark:text-amber-300">· Duty</span>}</h4>
          <div className="space-y-3">{visible.filter(s=>s.date===date).map(s=><div key={key(s)} className="text-sm">
            <p className="text-xs font-medium text-stone-500">{s.mealType}</p>
            {s.suggestion?<div className="flex items-start gap-3"><input type="checkbox" aria-label={"Include "+s.suggestion.name+" on "+date} disabled={busy} checked={selected.includes(key(s))} onChange={e=>setSelected(old=>e.target.checked?[...old,key(s)]:old.filter(k=>k!==key(s)))} className="mt-1 h-5 w-5 shrink-0 accent-emerald-700"/>
              {s.suggestion.imageUrl&&<img src={assetUrl(s.suggestion.imageUrl)??undefined} alt="" className="h-14 w-14 rounded-lg object-cover"/>}
              <div className="min-w-0 flex-1"><Link to={"/meals/"+s.suggestion.recipeId} className="font-semibold hover:underline">{s.suggestion.name}</Link>
                <p className="text-xs text-stone-500">{s.suggestion.servings} servings · {s.suggestion.availablePercent}% estimated pantry coverage{s.suggestion.totalTimeMinutes>0?" · "+s.suggestion.totalTimeMinutes+" min":""}{s.calories!==null?" · "+s.calories+" kcal/serving":""}{s.proteinGrams!==null?" · "+s.proteinGrams+" g protein/serving":""}</p>
                {!!s.suggestion.expiringIngredients.length&&<p className="text-xs text-emerald-700 dark:text-emerald-300">Uses expiring: {s.suggestion.expiringIngredients.map(i=>i.name).join(", ")}</p>}
                {!!s.suggestion.missingIngredients.length&&<p className="text-xs text-amber-700 dark:text-amber-300">Missing: {s.suggestion.missingIngredients.join(", ")}</p>}
                {!!s.suggestion.unverifiedIngredients.length&&<p className="text-xs text-stone-500">Check: {s.suggestion.unverifiedIngredients.join(", ")}</p>}
              </div></div>:<p className="text-xs text-stone-500">{s.reason}</p>}
          </div>)}</div>
        </div>)}
        {(missing.length>0||unknown.length>0)&&<div className="rounded-xl bg-stone-100 p-3 text-sm dark:bg-white/10"><h4 className="font-semibold">Shopping / pantry check</h4>{missing.length>0&&<p>Missing or insufficient: {missing.join(", ")}</p>}{unknown.length>0&&<p>Check amounts or units: {unknown.join(", ")}</p>}<p className="mt-1 text-xs text-stone-500">Ingredient names only, not purchase quantities. Estimates reserve the entire generated draft, so deselecting a meal may free additional stock. Nothing is added to shopping automatically.</p></div>}
        <button type="button" disabled={busy||!chosen.length} onClick={()=>void save()} className={button+" w-full"}>Save {chosen.length} selected meals</button>
      </div>}
    </form>}
  </section>;
}
