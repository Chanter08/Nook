import { formatDay } from "@/lib/dates";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ThemeToggle from "@/components/ThemeToggle";
import UtilityDashboard from "@/components/UtilityDashboard";
import { getMaintenance, getExpenses, getReadings, saveMaintenance, saveExpense, saveReading,
  completeMaintenance, getMaintenanceHistory, deleteHouseholdItem, localDate, euro,
  type MaintenanceTask, type MaintenanceLog, type HouseholdExpense, type UtilityReading,
  type MaintenanceInput, type ExpenseInput, type ReadingInput,
  getRecurringExpenses, saveRecurringExpense, type RecurringExpense, type RecurringInput } from "@/api/household";

const field = "mt-1 w-full rounded-xl border border-stone-200 bg-transparent p-2 text-sm dark:border-white/15";
const primary = "rounded-xl bg-emerald-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-40";
const secondary = "rounded-xl border border-stone-200 px-3 py-2 text-sm dark:border-white/15 disabled:opacity-40";
const panel = "rounded-2xl border border-stone-200 p-4 dark:border-white/10";
const categories = ["Groceries", "Electricity & water", "Internet & subscriptions", "Home maintenance", "Pets", "Household", "Other"];
const expenseColors: Record<string,string> = {
  "Groceries":"#15803d", "Electricity & water":"#2563eb", "Internet & subscriptions":"#9333ea",
  "Home maintenance":"#c2410c", "Pets":"#db2777", "Household":"#0d9488", "Other":"#64748b"
};
/** Brings a form into view when it opens; the button that opened it may be far away. */
const reveal = (form: HTMLFormElement | null) => form?.scrollIntoView({ behavior: "smooth", block: "start" });
function expenseColor(category: string) {
  if (Object.hasOwn(expenseColors, category)) return expenseColors[category];
  const palette = ["#4f46e5","#a16207","#be123c","#0369a1","#7e22ce"];
  return palette[Array.from(category).reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0)%palette.length];
}
function nextMonthStart() { const d = new Date(); return localDate(new Date(d.getFullYear(), d.getMonth()+1, 1)); }
const message = (e: unknown) => e instanceof Error ? e.message : "Something went wrong.";
function Field({label, children}: {label:string;children:ReactNode}) {return <label className="block text-sm font-medium">{label}{children}</label>;}
function FormActions({busy,onCancel}: {busy:boolean;onCancel:()=>void}) {return <div className="flex gap-2"><button className={primary} disabled={busy} type="submit">{busy?"Saving…":"Save"}</button><button className={secondary} disabled={busy} type="button" onClick={onCancel}>Cancel</button></div>;}
const emptyTask = (): MaintenanceInput => ({title:"",asset:"",modelNumber:null,warrantyUntil:null,manualUrl:null,notes:null,dueDate:localDate(),intervalDays:null});
const emptyExpense = (): ExpenseInput => ({description:"",category:"Groceries",amount:0,expenseDate:localDate(),dueDate:null,paidDate:localDate(),notes:null});
const emptyReading = (): ReadingInput => ({utilityType:"Electricity",meterName:"Main",reading:0,readingDate:localDate(),notes:null});

function Maintenance() {
  const [tasks,setTasks] = useState<MaintenanceTask[]>([]);
  const [draft,setDraft] = useState<MaintenanceInput|null>(null);
  const [editing,setEditing] = useState<number|undefined>();
  const [busy,setBusy] = useState(false);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const [history,setHistory] = useState<{id:number;rows:MaintenanceLog[]}|null>(null);
  const [completion,setCompletion] = useState<{id:number;date:string;notes:string}|null>(null);
  const refresh = useCallback(async () => {
    try { setTasks(await getMaintenance()); setError(""); }
    catch(e){setError(message(e));} finally{setLoading(false);}
  },[]);
  useEffect(()=>{void refresh();},[refresh]);
  const patch = (x:Partial<MaintenanceInput>) => setDraft(old=>old?{...old,...x}:old);
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!draft || busy) return; setBusy(true);setError("");
    try {await saveMaintenance(draft,editing);setDraft(null);await refresh();}
    catch(e){setError(message(e));}finally{setBusy(false);}
  }
  async function finish(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();if(!completion||busy)return;setBusy(true);setError("");
    try{await completeMaintenance(completion.id,completion.date,completion.notes||null);setCompletion(null);setHistory(null);await refresh();}
    catch(e){setError(message(e));}finally{setBusy(false);}
  }
  async function remove(id:number){if(!window.confirm("Delete this task and its maintenance history?"))return;setBusy(true);try{await deleteHouseholdItem("maintenance",id);setHistory(null);await refresh();}catch(e){setError(message(e));}finally{setBusy(false);}}
  async function showHistory(id:number){try{setHistory({id,rows:await getMaintenanceHistory(id)});}catch(e){setError(message(e));}}
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-stone-500 dark:text-stone-400">Recurring jobs, appliances, manuals and service history.</p><button className={primary} disabled={busy} onClick={()=>{setEditing(undefined);setDraft(emptyTask());}}>Add task</button></div>
    {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700 dark:bg-red-400/10 dark:text-red-300">{error} <button className="underline" onClick={()=>void refresh()}>Retry</button></p>}
    {draft&&<form key={editing??"new"} ref={reveal} className={panel+" scroll-mt-4 space-y-3"} onSubmit={submit}>
      <Field label="Task"><input className={field} required maxLength={150} value={draft.title} onChange={e=>patch({title:e.target.value})} placeholder="Clean AC filters"/></Field>
      <Field label="Appliance / asset"><input className={field} required maxLength={150} value={draft.asset} onChange={e=>patch({asset:e.target.value})} placeholder="Bedroom AC"/></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Next due"><input className={field} type="date" value={draft.dueDate??""} onChange={e=>patch({dueDate:e.target.value||null})}/></Field>
        <Field label="Repeat every (days; blank for once)"><input className={field} type="number" min={1} max={3650} value={draft.intervalDays??""} onChange={e=>patch({intervalDays:e.target.value?Number(e.target.value):null})}/></Field>
        <Field label="Model number"><input className={field} maxLength={150} value={draft.modelNumber??""} onChange={e=>patch({modelNumber:e.target.value||null})}/></Field>
        <Field label="Warranty expiry"><input className={field} type="date" value={draft.warrantyUntil??""} onChange={e=>patch({warrantyUntil:e.target.value||null})}/></Field>
      </div>
      <Field label="Manual URL"><input className={field} type="url" maxLength={1000} value={draft.manualUrl??""} onChange={e=>patch({manualUrl:e.target.value||null})}/></Field>
      <Field label="Notes / replacement parts"><textarea className={field} maxLength={1000} value={draft.notes??""} onChange={e=>patch({notes:e.target.value||null})}/></Field>
      <FormActions busy={busy} onCancel={()=>setDraft(null)}/>
    </form>}
    {loading&&<p>Loading maintenance…</p>}
    {!loading&&!tasks.length&&<p className="text-sm text-stone-500 dark:text-stone-400">No maintenance tasks yet.</p>}
    {tasks.map(t=><article key={t.id} className={panel+" space-y-2"}>
      <div className="flex justify-between gap-2"><div><h2 className="font-semibold">{t.title}</h2><p className="text-sm text-stone-500 dark:text-stone-400">{t.asset}{t.modelNumber?" · "+t.modelNumber:""}</p></div><p className={"text-sm "+(t.dueDate&&t.dueDate<=localDate()?"text-amber-700 dark:text-amber-300":"text-stone-500 dark:text-stone-400")}>{t.dueDate?"Due "+formatDay(t.dueDate):"No next due date"}</p></div>
      <p className="text-xs text-stone-500 dark:text-stone-400">{t.intervalDays?"Every "+t.intervalDays+" days · ":""}{t.lastCompletedDate?"Last completed "+formatDay(t.lastCompletedDate):"Not yet completed"}{t.warrantyUntil?" · Warranty until "+formatDay(t.warrantyUntil):""}</p>
      {t.notes&&<p className="text-sm whitespace-pre-wrap">{t.notes}</p>}{t.manualUrl&&/^https?:\/\//i.test(t.manualUrl)&&<a className="block w-fit text-sm underline" href={t.manualUrl} target="_blank" rel="noreferrer">Manual</a>}
      <div className="flex flex-wrap gap-2 pt-2"><button className={primary} disabled={busy} onClick={()=>setCompletion({id:t.id,date:localDate(),notes:""})}>Complete</button>
        <button className={secondary} disabled={busy} onClick={()=>{setEditing(t.id);setDraft({...t});}}>Edit</button>
        <button className={secondary} onClick={()=>history?.id===t.id?setHistory(null):void showHistory(t.id)}>History</button>
        <button className={secondary} disabled={busy} onClick={()=>void remove(t.id)}>Delete</button></div>
      {completion?.id===t.id&&<form onSubmit={finish} className="space-y-2"><Field label="Completed on"><input className={field} type="date" max={localDate()} required value={completion.date} onChange={e=>setCompletion({...completion,date:e.target.value})}/></Field><Field label="Service notes"><textarea className={field} maxLength={1000} value={completion.notes} onChange={e=>setCompletion({...completion,notes:e.target.value})}/></Field><FormActions busy={busy} onCancel={()=>setCompletion(null)}/></form>}
      {history?.id===t.id&&<div className="border-t pt-2 text-sm dark:border-white/10">{history.rows.length===0?"No completion history.":history.rows.map(h=><p key={h.id}>{formatDay(h.completedDate)}{h.notes?" — "+h.notes:""}</p>)}</div>}
    </article>)}
  </section>;
}

function Finances() {
  const [expenses,setExpenses] = useState<HouseholdExpense[]>([]);
  const [recurring,setRecurring] = useState<RecurringExpense[]>([]);
  const [recurringDraft,setRecurringDraft] = useState<RecurringInput|null>(null);
  const [recurringEditing,setRecurringEditing] = useState<number|undefined>();
  const [draft,setDraft] = useState<ExpenseInput|null>(null);
  const [editing,setEditing] = useState<number|undefined>();
  const [params] = useSearchParams();
  const targetId = Number(params.get("expense"));
  const [month,setMonth] = useState(()=>targetId>0?"":localDate().slice(0,7));
  const [receiptOnly,setReceiptOnly] = useState(false);
  const isReceipt = (e:HouseholdExpense)=>e.notes?.includes("Recorded from a reviewed shopping receipt.")??false;
  const [busy,setBusy] = useState(false);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const refresh = useCallback(async()=>{try{const expenses=await getExpenses();setExpenses(expenses);setRecurring(await getRecurringExpenses());setError("");}catch(e){setError(message(e));}finally{setLoading(false);}},[]);
  useEffect(()=>{void refresh(); const onFocus=()=>void refresh(); const onVisible=()=>{if(document.visibilityState==="visible")void refresh();}; window.addEventListener("focus",onFocus);document.addEventListener("visibilitychange",onVisible);return()=>{window.removeEventListener("focus",onFocus);document.removeEventListener("visibilitychange",onVisible);};},[refresh]);
  useEffect(()=>{if(!loading&&targetId>0)document.getElementById("expense-"+targetId)?.scrollIntoView({block:"center"});},[loading,targetId]);
  const patch=(x:Partial<ExpenseInput>)=>setDraft(old=>old?{...old,...x}:old);
  const visible=expenses.filter(e=>(!month||e.expenseDate.startsWith(month+"-"))&&(!receiptOnly||isReceipt(e)));
  const receiptCount=expenses.filter(isReceipt).length;
  const target=expenses.find(e=>e.id===targetId);
  const total=visible.reduce((a,e)=>a+e.amount,0);
  const outstanding=expenses.filter(e=>!e.paidDate).reduce((a,e)=>a+e.amount,0);
  const grouped=Object.entries(visible.reduce<Record<string,number>>((a,e)=>{a[e.category]=(a[e.category]??0)+e.amount;return a;},Object.create(null) as Record<string,number>)).sort((a,b)=>b[1]-a[1]);
  async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!draft||busy)return;setBusy(true);setError("");try{await saveExpense(draft,editing);setDraft(null);await refresh();}catch(e){setError(message(e));}finally{setBusy(false);}}
  async function submitRecurring(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!recurringDraft||busy)return;setBusy(true);setError("");try{await saveRecurringExpense(recurringDraft,recurringEditing);setRecurringDraft(null);await refresh();}catch(e){setError(message(e));}finally{setBusy(false);}}
  const patchRecurring=(x:Partial<RecurringInput>)=>setRecurringDraft(old=>old?{...old,...x}:old);
  async function markPaid(e:HouseholdExpense){setBusy(true);try{await saveExpense({...e,paidDate:localDate()},e.id);await refresh();}catch(err){setError(message(err));}finally{setBusy(false);}}
  async function remove(id:number){if(!window.confirm("Delete this expense?"))return;setBusy(true);try{await deleteHouseholdItem("expenses",id);await refresh();}catch(e){setError(message(e));}finally{setBusy(false);}}
  return <section className="space-y-4">
    <p className="text-sm text-stone-500 dark:text-stone-400">Shared EUR expense and bill ledger. Recurring bills are created automatically; no bank connection or payment processing.</p>
    <div className={panel+" space-y-3"}><div className="flex flex-wrap items-end justify-between gap-2"><Field label="Month"><input type="month" className={field} value={month} onChange={e=>setMonth(e.target.value)}/></Field><div className="flex flex-wrap gap-2"><button className={secondary} aria-pressed={!month} onClick={()=>setMonth(month?"":localDate().slice(0,7))}>{month?"All months":"This month"}</button><button className={secondary} disabled={busy} onClick={()=>void refresh()}>Refresh</button><button className={primary} disabled={busy} onClick={()=>{setEditing(undefined);setDraft(emptyExpense());}}>Add expense</button></div></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={receiptOnly} onChange={e=>setReceiptOnly(e.target.checked)}/> Receipt expenses only ({receiptCount} across all months)</label>
      {!loading&&month&&receiptCount>0&&<p className="text-xs text-stone-500 dark:text-stone-400">Receipts are listed by purchase date, not scan date. Select All months to find older receipts.</p>}
      {!loading&&<><div className="grid grid-cols-2 gap-3"><div><p className="text-xs text-stone-500 dark:text-stone-400">Recorded in {month?"selected month":"all months"}</p><p className="text-2xl font-semibold">{euro(total)}</p></div><div><p className="text-xs text-stone-500 dark:text-stone-400">Outstanding (all months)</p><p className="text-2xl font-semibold">{euro(outstanding)}</p></div></div>
      {grouped.map(([name,value])=><div key={name}><div className="flex justify-between text-sm"><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{backgroundColor:expenseColor(name)}}/>{name}</span><span>{euro(value)}</span></div><div className="mt-1 h-2 rounded-full bg-stone-100 dark:bg-white/10"><div className="h-full rounded-full" style={{backgroundColor:expenseColor(name),width:(total>0?100*value/total:0)+"%"}}/></div></div>)}</>}
    </div>
    {error&&<p role="alert" className="text-sm text-red-600 dark:text-red-300">{error} <button className="underline" onClick={()=>void refresh()}>Retry</button></p>}
    <section className={panel+" space-y-3"}>
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">Recurring expenses</h2><p className="text-xs text-stone-500 dark:text-stone-400">Monthly on the first. Edit the default for future bills.</p></div>
        <button className={primary} disabled={busy} onClick={()=>{setRecurringEditing(undefined);setRecurringDraft({description:"",category:"Internet & subscriptions",amount:0,nextDate:nextMonthStart(),isActive:true});}}>Add recurring</button></div>
      {recurringDraft&&<form key={recurringEditing??"new"} ref={reveal} className="scroll-mt-4 space-y-3 rounded-xl border border-stone-200 p-3 dark:border-white/10" onSubmit={submitRecurring}>
        <Field label="Description"><input className={field} required maxLength={200} value={recurringDraft.description} onChange={e=>patchRecurring({description:e.target.value})}/></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Category"><select className={field} value={recurringDraft.category} onChange={e=>patchRecurring({category:e.target.value})}>{[...new Set([...categories,recurringDraft.category])].map(c=><option key={c}>{c}</option>)}</select></Field>
          <Field label="Default monthly amount (€)"><input className={field} required type="number" min="0" step="0.01" value={recurringDraft.amount} onChange={e=>patchRecurring({amount:Number(e.target.value)})}/></Field>
          {recurringEditing===undefined&&<Field label="First billing month"><input className={field} type="month" required min={localDate().slice(0,7)} value={recurringDraft.nextDate.slice(0,7)} onChange={e=>patchRecurring({nextDate:e.target.value+"-01"})}/></Field>}
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={recurringDraft.isActive} onChange={e=>patchRecurring({isActive:e.target.checked})}/>Active schedule</label>
        <p className="text-xs text-stone-500 dark:text-stone-400">Editing the default does not change existing monthly bills. Paused months are skipped when reactivated.</p>
        <FormActions busy={busy} onCancel={()=>setRecurringDraft(null)}/>
      </form>}
      {!loading&&!recurring.length&&<p className="text-sm text-stone-500 dark:text-stone-400">No recurring expenses yet.</p>}
      {recurring.map(item=><div key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 dark:border-white/10"><div className="min-w-0 flex-1"><p className="font-medium">{item.description}</p><p className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400"><span className="h-2 w-2 rounded-full" style={{backgroundColor:expenseColor(item.category)}}/>{item.category} · {item.isActive?"Next "+formatDay(item.nextDate):"Paused"}</p></div><div className="text-right"><p className="font-semibold">{euro(item.amount)}<span className="text-xs font-normal text-stone-500 dark:text-stone-400"> / month</span></p><button className={secondary+" mt-1"} disabled={busy} onClick={()=>{setRecurringEditing(item.id);setRecurringDraft({...item});}}>Edit schedule</button></div></div>)}
    </section>
    {draft&&<form key={editing??"new"} ref={reveal} className={panel+" scroll-mt-4 space-y-3"} onSubmit={submit}>
      {editing!==undefined&&expenses.some(item=>item.id===editing&&item.recurringExpenseId)&&<p className="rounded-xl bg-stone-100 p-3 text-xs dark:bg-white/10">Editing this month's bill only. A credit or discount here will not change future recurring amounts.</p>}
      <Field label="Description"><input className={field} required maxLength={200} value={draft.description} onChange={e=>patch({description:e.target.value})}/></Field>
      <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Category"><select className={field} value={draft.category} onChange={e=>patch({category:e.target.value})}>{[...new Set([...categories,draft.category])].map(c=><option key={c}>{c}</option>)}</select></Field>
      <Field label="Amount (€)"><input className={field} required type="number" min="0" step="0.01" value={draft.amount} onChange={e=>patch({amount:Number(e.target.value)})}/></Field>
      <Field label="Expense date"><input className={field} required type="date" value={draft.expenseDate} onChange={e=>patch({expenseDate:e.target.value})}/></Field>
      <Field label="Bill due date (optional)"><input className={field} type="date" value={draft.dueDate??""} onChange={e=>patch({dueDate:e.target.value||null})}/></Field>
      <Field label="Paid date (blank = unpaid)"><input className={field} type="date" value={draft.paidDate??""} onChange={e=>patch({paidDate:e.target.value||null})}/></Field></div>
      <Field label="Notes"><textarea className={field} maxLength={1000} value={draft.notes??""} onChange={e=>patch({notes:e.target.value||null})}/></Field>
      <FormActions busy={busy} onCancel={()=>setDraft(null)}/>
    </form>}
    {loading&&<p>Loading expenses…</p>}
    {!loading&&!error&&targetId>0&&!target&&<p role="alert" className="text-sm text-amber-700 dark:text-amber-300">Expense #{targetId} was not found in the refreshed ledger. Do not import the receipt again until checked.</p>}
    {!loading&&target&&!visible.some(e=>e.id===targetId)&&<button className={secondary} onClick={()=>{setMonth(target.expenseDate.slice(0,7));setReceiptOnly(false);}}>Show expense #{targetId} ({formatDay(target.expenseDate)})</button>}
    {!loading&&!visible.length&&<p className="text-sm text-stone-500 dark:text-stone-400">No expenses match the selected filters.</p>}
    {visible.map(e=><article key={e.id} id={"expense-"+e.id} className={panel+" space-y-2"+(targetId===e.id?" ring-2 ring-emerald-500":"")}><div className="flex justify-between gap-2"><div><h2 className="font-semibold">{e.description}</h2><p className="flex flex-wrap items-center gap-1.5 text-sm text-stone-500 dark:text-stone-400"><span className="h-2.5 w-2.5 rounded-full" style={{backgroundColor:expenseColor(e.category)}}/>{e.category} · {formatDay(e.expenseDate)}{isReceipt(e)&&<span className="rounded bg-stone-100 px-1.5 py-0.5 text-xs dark:bg-white/10">Receipt</span>}{e.recurringExpenseId&&<span className="rounded bg-stone-100 px-1.5 py-0.5 text-xs dark:bg-white/10">Recurring</span>}</p></div><strong>{euro(e.amount)}</strong></div>
      <p className={"text-xs "+(!e.paidDate?"text-amber-700 dark:text-amber-300":"text-stone-500 dark:text-stone-400")}>{e.paidDate?"Paid "+formatDay(e.paidDate):e.dueDate?"Unpaid · Due "+formatDay(e.dueDate):"Unpaid"}</p>{e.notes&&<p className="text-sm">{e.notes}</p>}
      <div className="flex flex-wrap gap-2">{!e.paidDate&&<button className={primary} disabled={busy} onClick={()=>void markPaid(e)}>Mark paid</button>}<button className={secondary} disabled={busy} onClick={()=>{setEditing(e.id);setDraft({...e});}}>Edit</button><button className={secondary} disabled={busy} onClick={()=>void remove(e.id)}>Delete</button></div></article>)}
  </section>;
}

function Utilities() {
  const [readings,setReadings] = useState<UtilityReading[]>([]);
  const [draft,setDraft] = useState<ReadingInput|null>(null);
  const [editing,setEditing] = useState<number|undefined>();
  const [busy,setBusy] = useState(false);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const refresh=useCallback(async()=>{try{setReadings(await getReadings());setError("");}catch(e){setError(message(e));}finally{setLoading(false);}},[]);
  useEffect(()=>{void refresh();},[refresh]);
  const patch=(x:Partial<ReadingInput>)=>setDraft(old=>old?{...old,...x}:old);
  const groups = new Map<string,UtilityReading[]>();
  for (const r of readings) {const key=r.utilityType+" · "+r.meterName.toLowerCase();groups.set(key,[...(groups.get(key)??[]),r]);}
  async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!draft||busy)return;setBusy(true);setError("");try{await saveReading(draft,editing);setDraft(null);await refresh();}catch(e){setError(message(e));}finally{setBusy(false);}}
  async function remove(id:number){if(!window.confirm("Delete this meter reading?"))return;setBusy(true);try{await deleteHouseholdItem("readings",id);await refresh();}catch(e){setError(message(e));}finally{setBusy(false);}}
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-stone-500 dark:text-stone-400">Log cumulative meter readings. Consumption is the difference between readings for the same meter.</p><button className={primary} disabled={busy} onClick={()=>{setEditing(undefined);setDraft(emptyReading());}}>Add reading</button></div>
    {error&&<p role="alert" className="text-sm text-red-600 dark:text-red-300">{error} <button className="underline" onClick={()=>void refresh()}>Retry</button></p>}
    {draft&&<form key={editing??"new"} ref={reveal} className={panel+" scroll-mt-4 space-y-3"} onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Utility"><select className={field} value={draft.utilityType} onChange={e=>patch({utilityType:e.target.value as UtilityReading["utilityType"]})}><option>Electricity</option><option>Water</option></select></Field>
      <Field label="Meter name"><input className={field} required maxLength={100} value={draft.meterName} onChange={e=>patch({meterName:e.target.value})}/></Field>
      <Field label={draft.utilityType==="Electricity"?"Cumulative reading (kWh)":"Cumulative reading (m³)"}><input className={field} type="number" min={0} step="0.001" required value={draft.reading} onChange={e=>patch({reading:Number(e.target.value)})}/></Field>
      <Field label="Date"><input className={field} required type="date" max={localDate()} value={draft.readingDate} onChange={e=>patch({readingDate:e.target.value})}/></Field></div>
      <Field label="Notes"><textarea className={field} maxLength={500} value={draft.notes??""} onChange={e=>patch({notes:e.target.value||null})}/></Field>
      <FormActions busy={busy} onCancel={()=>setDraft(null)}/>
    </form>}
    {loading&&<p>Loading readings…</p>}
    {!loading&&<UtilityDashboard readings={readings}/>}
    {!loading&&!readings.length&&<p className="text-sm text-stone-500 dark:text-stone-400">No readings yet. Add two readings for a meter to calculate usage.</p>}
    {[...groups.entries()].map(([key,rows])=>{const [latest,previous]=rows;const units=latest.utilityType==="Electricity"?"kWh":"m³";const difference=previous?latest.reading-previous.reading:null;const days=previous?(Date.parse(latest.readingDate)-Date.parse(previous.readingDate))/86400000:0;return <article key={key} className={panel+" space-y-3"}>
      <h2 className="font-semibold">{latest.utilityType} · {latest.meterName}</h2>
      <div className="grid grid-cols-2 gap-2"><div><p className="text-xs text-stone-500 dark:text-stone-400">Latest reading</p><p className="text-xl font-semibold">{latest.reading.toLocaleString("en-MT")} {units}</p></div><div><p className="text-xs text-stone-500 dark:text-stone-400">Usage since previous</p><p className="text-xl font-semibold">{difference===null||difference<0||days<=0?"—":Number(difference.toFixed(3))+" "+units}</p>{difference!==null&&difference>=0&&days>0&&<p className="text-xs text-stone-500 dark:text-stone-400">{(difference/days).toFixed(2)} {units}/day over {days} days</p>}</div></div>
      {difference!==null&&(difference<0||days<=0)&&<p className="text-xs text-amber-700 dark:text-amber-300">Meter reset, replacement or same-day reading: review before interpreting usage.</p>}
      {rows.map(r=><div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-sm dark:border-white/10"><div><p>{formatDay(r.readingDate)} · {r.reading.toLocaleString("en-MT")} {units}</p>{r.notes&&<p className="text-xs text-stone-500 dark:text-stone-400">{r.notes}</p>}</div><div className="flex gap-1"><button className={secondary} disabled={busy} onClick={()=>{setEditing(r.id);setDraft({...r});}}>Edit</button><button className={secondary} disabled={busy} onClick={()=>void remove(r.id)}>Delete</button></div></div>)}
    </article>;})}
    <p className="text-xs text-stone-500 dark:text-stone-400">Forecasts are for planning only. Record actual bills in Finances.</p>
  </section>;
}

export default function HouseholdPage({section}: {section:"maintenance"|"finances"|"utilities"}) {
  return <main className="mx-auto min-h-dvh w-full max-w-3xl lg:max-w-6xl px-4 pb-28 pt-8 sm:px-6 lg:px-8">
    <header className="mb-5 flex items-center justify-between gap-3"><div><Link to="/us" className="text-sm text-emerald-700 dark:text-emerald-300">← Our home</Link><h1 className="mt-1 text-3xl font-semibold">{section==="maintenance"?"Home maintenance":section==="finances"?"Household finances":"Utilities"}</h1></div><ThemeToggle/></header>
    <nav className="mb-6 flex flex-wrap gap-2">{(["maintenance","finances","utilities"] as const).map(s=><Link className={section===s?primary:secondary} aria-current={section===s?"page":undefined} key={s} to={"/"+s}>{s==="maintenance"?"Maintenance":s==="finances"?"Finances":"Utilities"}</Link>)}</nav>
    {section==="maintenance"?<Maintenance/>:section==="finances"?<Finances/>:<Utilities/>}
  </main>;
}
