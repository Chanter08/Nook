import { formatDay } from "@/lib/dates";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMaintenance, getExpenses, localDate, plusDays, euro, type MaintenanceTask, type HouseholdExpense } from "@/api/household";
import { getPantry } from "@/api/pantry";
import { CheckSquare, CalendarDays, CheckCircle2, Package, Wrench, Wallet } from "lucide-react";
import { eventCoversDate, getEventUntil } from "@/lib/calendarEvents";
import { getEventTime } from "@/lib/homeDashboard";
import { wasteSchedule, wasteTypes } from "@/lib/wasteSchedule";
import type { CalendarEvent } from "@/types/calendar";
import { getChores, completeChore } from "@/api/chores";
import type { PantryItem } from "@/types/pantry";
import type { Chore } from "@/types/chore";

type Data = { maintenance: MaintenanceTask[]; expenses: HouseholdExpense[]; pantry: PantryItem[]; chores: Chore[] };
type Attention = { key: string; title: string; detail: string; to: string; due: string; overdue: boolean };
const blank: Data = {maintenance:[],expenses:[],pantry:[],chores:[]};

export default function HomeAttention({events,calendarLoading,calendarError}:{events:CalendarEvent[];calendarLoading:boolean;calendarError:boolean}) {
  const [data,setData] = useState<Data>(blank);
  const [failed,setFailed] = useState<string[]>([]);
  const [loading,setLoading] = useState(true);
  const refresh = useCallback(async () => {
    const results = await Promise.allSettled([getMaintenance(), getExpenses(), getPantry(), getChores()] as const);
    const [maintenance,expenses,pantry,chores] = results;
    setData(old=>({maintenance:maintenance.status==="fulfilled"?maintenance.value:old.maintenance,
      expenses:expenses.status==="fulfilled"?expenses.value:old.expenses,
      pantry:pantry.status==="fulfilled"?pantry.value.items:old.pantry,
      chores:chores.status==="fulfilled"?chores.value:old.chores}));
    setFailed(results.flatMap((r,i)=>r.status==="rejected"?[["maintenance","finances","pantry","chores"][i]]:[]));
    setLoading(false);
  },[]);
  useEffect(()=>{
    void refresh();
    const update=()=>{if(!document.hidden)void refresh();};
    window.addEventListener("focus",update);
    document.addEventListener("visibilitychange",update);
    return()=>{window.removeEventListener("focus",update);document.removeEventListener("visibilitychange",update);};
  },[refresh]);
  const today=localDate(), horizon=plusDays(7);
  const attention: Attention[] = [];
  for(const t of data.maintenance) {
    if(t.dueDate&&t.dueDate<=horizon)attention.push({key:"m"+t.id,title:t.title,detail:t.asset+" · Maintenance",to:"/maintenance",due:t.dueDate,overdue:t.dueDate<today});
    if(t.warrantyUntil&&t.warrantyUntil>=today&&t.warrantyUntil<=plusDays(30))attention.push({key:"w"+t.id,title:t.asset+" warranty expires",detail:t.title,to:"/maintenance",due:t.warrantyUntil,overdue:false});
  }
  for(const e of data.expenses)if(!e.paidDate&&e.dueDate&&e.dueDate<=horizon)attention.push({key:"e"+e.id,title:e.description,detail:euro(e.amount)+" · Unpaid bill",to:"/finances",due:e.dueDate,overdue:e.dueDate<today});
  for(const p of data.pantry) {
    if(p.expiryDate&&p.expiryDate<=horizon&&p.quantity!==0)attention.push({key:"p"+p.id,title:p.name+(p.expiryDate<today?"":" expires"),detail:p.storageLocation+" · "+(p.quantity??"Unknown amount")+" "+(p.unit??""),to:"/pantry",due:p.expiryDate,overdue:p.expiryDate<today});
    else if(p.isLowStock)attention.push({key:"l"+p.id,title:p.name+" running low",detail:p.storageLocation,to:"/pantry",due:horizon,overdue:false});
  }
  for(const c of data.chores)if(!c.isCompleted&&c.dueDate&&c.dueDate<=horizon)attention.push({key:"c"+c.id,title:c.title,detail:"Chore"+(c.assignedTo?" · "+c.assignedTo:""),to:"/us",due:c.dueDate,overdue:c.dueDate<today});
  attention.sort((a,b)=>a.due.localeCompare(b.due)||a.title.localeCompare(b.title));
  const [expanded,setExpanded] = useState(false);
  const [todayExpanded,setTodayExpanded] = useState(false);
  const [busy,setBusy] = useState<number|null>(null);
  const [actionError,setActionError] = useState("");
  const todayItems=attention.filter(a=>a.due<=today&&!a.key.startsWith("l"));
  const upcoming=attention.filter(a=>a.due>today||a.key.startsWith("l"));
  const done=data.chores.filter(c=>c.lastCompletedDate&&localDate(new Date(c.lastCompletedDate))===today&&!todayItems.some(a=>a.key==="c"+c.id));
  const todaysEvents=events.filter(e=>eventCoversDate(e,today));
  const wasteKind=wasteSchedule[new Date().getDay()];
  const waste=wasteKind?wasteTypes[wasteKind]:undefined;
  const total=todayItems.length+done.length+todaysEvents.length+(waste?1:0);
  async function complete(id:number){
    if(busy!==null)return;
    setBusy(id);setActionError("");
    try{
      const updated=await completeChore(id);
      setData(old=>({...old,chores:old.chores.map(c=>c.id===id?updated:c)}));
      await refresh();
    }catch{setActionError("Could not complete the chore. Refresh to check its status before trying again.");}
    finally{setBusy(null);}
  }
  // Every item uses the same 44px icon slot and the same content gutter.
  // Keep the chore completion target large without shifting its label.
  const rowClass="flex min-h-14 min-w-0 items-center gap-2 py-2";
  const iconSlot="flex h-11 w-11 shrink-0 items-center justify-center";
  const contentClass="flex min-w-0 flex-1 items-center gap-2";
  const statusClass="max-w-[35%] shrink-0 text-right text-xs text-stone-500 dark:text-stone-400";
  const iconColor="text-emerald-800 dark:text-emerald-300";
  function attentionIcon(a:Attention){
    const Icon=a.to==="/maintenance"?Wrench:a.to==="/finances"?Wallet:a.to==="/pantry"?Package:CheckSquare;
    return <span aria-hidden="true" className={iconSlot}><Icon size={20} className={iconColor}/></span>;
  }
  function detail(a:Attention){
    return <><div className="min-w-0 flex-1"><p className="break-words text-sm font-medium">{a.title}</p><p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">{a.detail}</p></div><span className={"max-w-[35%] shrink-0 text-right text-xs "+(a.overdue?"text-amber-700 dark:text-amber-300":"text-stone-500 dark:text-stone-400")}>{a.key.startsWith("l")?"Low stock":a.overdue?(a.key.startsWith("p")?"Expired":"Overdue"):a.due===today?"Today":formatDay(a.due)} ›</span></>;
  }
  return <div className="grid min-w-0 gap-4">
    <section className="nook-panel rounded-3xl p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2"><h2 className="text-xl font-semibold text-emerald-950 dark:text-emerald-100">Today</h2><span className="text-xs text-stone-500 dark:text-stone-400">{loading||calendarLoading?"Checking…":failed.length||calendarError?"Partial view":total+" items"}</span></div>
      {!!failed.length&&<p role="status" className="mt-3 text-xs text-amber-700 dark:text-amber-300">Could not refresh {failed.join(", ")}. Some records may be missing or out of date.</p>}
      {calendarError&&<p className="mt-2 text-xs text-amber-700 dark:text-amber-300">Calendar unavailable.</p>}
      {actionError&&<p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">{actionError}</p>}
      <div className="mt-2 divide-y divide-stone-100 dark:divide-white/10">
        {waste&&<Link to="/plans" className={rowClass}><span aria-hidden="true" className={iconSlot}><span className={"h-4 w-4 rounded-full border border-stone-400 "+waste.color}/></span><span className={contentClass}><span className="min-w-0 flex-1 break-words text-sm font-medium">{waste.label}</span><span className={statusClass}>Scheduled ›</span></span></Link>}
        {(todayExpanded?todayItems:todayItems.slice(0,4)).map(a=>a.key.startsWith("c")?
          <div key={a.key} className={rowClass}>
            <button type="button" aria-label={"Complete "+a.title} disabled={busy!==null||failed.includes("chores")} onClick={()=>void complete(Number(a.key.slice(1)))} className={iconSlot+" rounded-xl "+iconColor+" hover:bg-emerald-50 disabled:opacity-50 dark:hover:bg-white/10"}><CheckSquare size={20}/></button>
            <Link to={a.to} className={contentClass}>{detail(a)}</Link>
          </div>:
          <Link key={a.key} to={a.to} className={rowClass}>{attentionIcon(a)}<div className={contentClass}>{detail(a)}</div></Link>
        )}
        {(todayExpanded?todaysEvents:todaysEvents.slice(0,2)).map(e=><Link key={e.id+"-"+e.start} to="/plans" className={rowClass}><span aria-hidden="true" className={iconSlot}><CalendarDays size={20} className={iconColor}/></span><span className={contentClass}><span className="min-w-0 flex-1 break-words text-sm font-medium">{e.title}</span><span className={statusClass}>{getEventUntil(e)??getEventTime(e)}</span></span></Link>)}
        {(todayExpanded?done:done.slice(0,2)).map(c=><Link to="/us" key={c.id} className={rowClass+" text-stone-500 dark:text-stone-400"}><span aria-hidden="true" className={iconSlot}><CheckCircle2 size={20} className="text-emerald-600"/></span><span className={contentClass}><span className="min-w-0 flex-1 break-words text-sm line-through">{c.title}</span><span className={statusClass}>Done</span></span></Link>)}
      </div>
      {!loading&&!calendarLoading&&!failed.length&&!calendarError&&!total&&<p className="mt-3 text-sm text-stone-500 dark:text-stone-400">You're all caught up today.</p>}
      {(todayItems.length>4||todaysEvents.length>2||done.length>2)&&<button type="button" className="mt-3 min-h-10 text-sm font-medium text-emerald-800 dark:text-emerald-300" onClick={()=>setTodayExpanded(x=>!x)}>{todayExpanded?"Show less":"View all today's items"}</button>}
      <div className="mt-2 flex items-center justify-between gap-3"><Link to="/us" className="inline-flex min-h-10 items-center text-sm font-medium text-emerald-800 dark:text-emerald-300">All chores ›</Link><button type="button" className="min-h-10 text-xs underline text-stone-500 dark:text-stone-400" onClick={()=>void refresh()}>Refresh</button></div>
    </section>
    <section className="nook-panel rounded-3xl p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2"><div><p className="text-xs text-emerald-700 dark:text-emerald-300">Home at a glance</p><h2 className="text-lg font-semibold">Needs your attention</h2></div></div>
      {loading&&<p className="mt-3 text-sm text-stone-500 dark:text-stone-400">Checking household records…</p>}
      {!loading&&!failed.length&&!upcoming.length&&<p className="mt-3 text-sm text-stone-500 dark:text-stone-400">Nothing else due soon.</p>}
      {!!failed.length&&<p className="mt-2 text-xs text-amber-700 dark:text-amber-300">Some information could not be refreshed.</p>}
      <div className="mt-3 divide-y divide-stone-100 dark:divide-white/10">{(expanded?upcoming:upcoming.slice(0,5)).map(a=><Link key={a.key} to={a.to} className={rowClass}>{attentionIcon(a)}<div className={contentClass}>{detail(a)}</div></Link>)}</div>
      {upcoming.length>5&&<button type="button" className="mt-2 text-sm font-medium text-emerald-700 dark:text-emerald-300" onClick={()=>setExpanded(x=>!x)}>{expanded?"Show less":"View all "+upcoming.length+" items"}</button>}
      <div className="mt-4 grid grid-cols-3 gap-2">{[["/maintenance","Maintenance"],["/finances","Finances"],["/utilities","Utilities"]].map(([to,label])=><Link key={to} to={to} className="flex min-h-11 items-center justify-center rounded-xl bg-stone-100 px-1 py-2 text-center text-xs font-medium dark:bg-white/10">{label}</Link>)}</div>
    </section>
  </div>;
}
