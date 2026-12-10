import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMaintenance, getExpenses, localDate, plusDays, euro, type MaintenanceTask, type HouseholdExpense } from "@/api/household";
import { getPantry } from "@/api/pantry";
import { getChores } from "@/api/chores";
import type { PantryItem } from "@/types/pantry";
import type { Chore } from "@/types/chore";

type Data = { maintenance: MaintenanceTask[]; expenses: HouseholdExpense[]; pantry: PantryItem[]; chores: Chore[] };
type Attention = { key: string; title: string; detail: string; to: string; due: string; overdue: boolean };
const blank: Data = {maintenance:[],expenses:[],pantry:[],chores:[]};

export default function HomeAttention() {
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
    if(p.expiryDate&&p.expiryDate<=horizon&&p.quantity!==0)attention.push({key:"p"+p.id,title:p.name+(p.expiryDate<today?" expired":" expires"),detail:p.storageLocation+" · "+(p.quantity??"Unknown amount")+" "+(p.unit??""),to:"/pantry",due:p.expiryDate,overdue:p.expiryDate<today});
    else if(p.isLowStock)attention.push({key:"l"+p.id,title:p.name+" running low",detail:p.storageLocation,to:"/pantry",due:horizon,overdue:false});
  }
  for(const c of data.chores)if(!c.isCompleted&&c.dueDate&&c.dueDate<=horizon)attention.push({key:"c"+c.id,title:c.title,detail:"Chore"+(c.assignedTo?" · "+c.assignedTo:""),to:"/us",due:c.dueDate,overdue:c.dueDate<today});
  attention.sort((a,b)=>a.due.localeCompare(b.due)||a.title.localeCompare(b.title));
  const [expanded,setExpanded] = useState(false);
  return <section className="mt-6 rounded-3xl border border-stone-200 p-4 sm:p-5 dark:border-white/10">
    <div className="flex items-center justify-between gap-2"><div><p className="text-sm text-emerald-700 dark:text-emerald-400">Your daily briefing</p><h2 className="text-xl font-semibold">Needs your attention</h2></div><button type="button" className="text-sm underline" onClick={()=>void refresh()}>Refresh</button></div>
    {loading&&<p className="mt-3 text-sm text-stone-500">Checking household records…</p>}
    {!!failed.length&&<p role="status" className="mt-3 text-sm text-amber-700 dark:text-amber-300">Could not refresh {failed.join(", ")}. Some information may be missing or out of date.</p>}
    {!loading&&!failed.length&&!attention.length&&<p className="mt-3 text-sm text-stone-500">Nothing due soon. You're all caught up.</p>}
    <div className="mt-3 divide-y divide-stone-100 dark:divide-white/10">
      {(expanded?attention:attention.slice(0,5)).map(a=><Link key={a.key} to={a.to} className="flex items-center justify-between gap-2 py-3"><div className="min-w-0"><p className="font-medium">{a.title}</p><p className="text-xs text-stone-500">{a.detail}</p></div><span className={"shrink-0 text-xs "+(a.overdue?"text-amber-700 dark:text-amber-300":"text-stone-500")}>{a.key.startsWith("l")?"Low stock":a.overdue?"Overdue · "+a.due:a.due===today?"Today":a.due} ›</span></Link>)}
    </div>
    {attention.length>5&&<button type="button" className="mt-2 text-sm font-medium text-emerald-700 dark:text-emerald-300" onClick={()=>setExpanded(x=>!x)}>{expanded?"Show less":"View all "+attention.length+" items"}</button>}
    <div className="mt-4 grid grid-cols-3 gap-2">{[["/maintenance","Maintenance"],["/finances","Finances"],["/utilities","Utilities"]].map(([to,label])=><Link key={to} to={to} className="rounded-xl bg-stone-100 p-3 text-center text-xs font-medium dark:bg-white/10">{label}</Link>)}</div>
  </section>;
}
