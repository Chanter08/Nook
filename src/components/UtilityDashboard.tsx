import { formatDay } from "@/lib/dates";
import { useEffect, useState } from "react";
import { euro,localDate,type UtilityReading } from "@/api/household";
import { defaults,settingsFrom,monthlyUsage,latestRate,electricityCost,waterCost,type Settings } from "@/lib/utilityForecast";

const panel="min-w-0 rounded-2xl border border-stone-200 p-4 dark:border-white/10";
const field="mt-1 w-full rounded-xl border border-stone-200 bg-transparent p-2 text-sm dark:border-white/15";
const storage="nook:utility-assumptions:v1";
const num=(n:number,digits=1)=>n.toLocaleString("en-MT",{maximumFractionDigits:digits});
function UsageChart({rows,water,today}:{rows:UtilityReading[];water:boolean;today:string}) {
  const values=monthlyUsage(rows,today);
  const max=Math.max(1,...values.map(v=>v.usage??0));
  const unit=water?"m³":"kWh";
  const recent=values[values.length-1],prev=values[values.length-2];
  return <section className={panel+" space-y-3"}>
    <h3 className="font-semibold">{water?"Water":"Electricity"} consumption</h3>
    <div><p className="text-xs text-stone-500 dark:text-stone-400">This month — recorded coverage</p><p className="text-2xl font-semibold">{recent.usage===null?"—":num(recent.usage,2)+" "+unit}</p>
      <p className="text-xs text-stone-500 dark:text-stone-400">{recent.coveredDays} of {recent.days} calendar days covered</p>
      {prev.usage!==null&&prev.coveredDays===prev.days&&recent.usage!==null&&recent.coveredDays===recent.days&&prev.usage>0&&<p className="text-xs">Change vs prior month: {num((recent.usage/prev.usage-1)*100)}%</p>}</div>
    {!values.some(v=>v.usage!==null)?<p className="text-sm text-stone-500 dark:text-stone-400">Add two dated readings for this meter to show consumption.</p>:<div className="overflow-x-auto">
      <div className="grid min-w-[280px] grid-cols-12 gap-1">
        {values.map(v=><div key={v.month} className="flex min-w-0 flex-col items-center gap-1" title={v.month+": "+(v.usage===null?"No readings":num(v.usage,2)+" "+unit+" ("+v.coveredDays+" days covered)")}>
          <span className="text-[10px] tabular-nums">{v.usage===null?"—":num(v.usage,water?1:0)}</span>
          <div className="flex h-28 w-full items-end rounded bg-stone-50 dark:bg-white/[0.03]">
            {v.usage!==null&&<div className={"w-full rounded-t "+(water?"bg-sky-500":"bg-amber-500")+(v.coveredDays<v.days?" opacity-50":"")} style={{height:Math.max(1,v.usage/max*100)+"%"}}/>}
          </div>
          <span className="text-[10px] text-stone-500 dark:text-stone-400">{new Date(v.month+"-01T00:00:00Z").toLocaleDateString("en-MT",{month:"short",timeZone:"UTC"})}</span>
        </div>)}
      </div>
    </div>}
    <p className="text-xs text-stone-500 dark:text-stone-400">Last 12 months in {unit}. Pale bars indicate partial coverage; dashes mean unknown, not zero. Usage between readings is distributed evenly across the days.</p>
    <details className="text-sm"><summary className="cursor-pointer">Monthly data</summary><div className="mt-2 overflow-auto"><table className="w-full text-left text-xs"><thead><tr><th>Month</th><th>Usage ({unit})</th><th>Days covered</th></tr></thead><tbody>{values.map(v=><tr key={v.month} className="border-t border-stone-100 dark:border-white/10"><td className="py-1">{v.month}</td><td>{v.usage===null?"Unknown":num(v.usage,2)}</td><td>{v.coveredDays}/{v.days}</td></tr>)}</tbody></table></div></details>
  </section>;
}
export default function UtilityDashboard({readings}:{readings:UtilityReading[]}) {
  const [settings,setSettings]=useState<Settings>(()=>{try{return settingsFrom(JSON.parse(localStorage.getItem(storage)??"null"));}catch{return defaults;}});
  const [electricityMeter,setElectricityMeter]=useState("");
  const [waterMeter,setWaterMeter]=useState("");
  const [manualElectricity,setManualElectricity]=useState("");
  const [manualWater,setManualWater]=useState("");
  useEffect(()=>{try{localStorage.setItem(storage,JSON.stringify(settings));}catch{/* optional local preferences */}},[settings]);
  const meters=(type:UtilityReading["utilityType"])=>[...new Set(readings.filter(r=>r.utilityType===type).map(r=>r.meterName.trim().toLowerCase()))].sort();
  const electricMeters=meters("Electricity"),waterMeters=meters("Water");
  const eMeter=electricMeters.includes(electricityMeter)?electricityMeter:electricMeters.includes("main")?"main":electricMeters[0]??"";
  const wMeter=waterMeters.includes(waterMeter)?waterMeter:waterMeters.includes("main")?"main":waterMeters[0]??"";
  const eRows=readings.filter(r=>r.utilityType==="Electricity"&&r.meterName.trim().toLowerCase()===eMeter);
  const wRows=readings.filter(r=>r.utilityType==="Water"&&r.meterName.trim().toLowerCase()===wMeter);
  const eRate=latestRate(eRows),wRate=latestRate(wRows);
  const override=(text:string,rate:ReturnType<typeof latestRate>)=>text.trim()!==""?(Number.isFinite(Number(text))&&Number(text)>=0?Number(text):null):rate?rate.daily*settings.days:null;
  const eUsage=override(manualElectricity,eRate),wUsage=override(manualWater,wRate);
  const electric=eUsage===null?null:electricityCost(eUsage,settings.days,settings);
  const water=wUsage===null?null:waterCost(wUsage,settings.days,settings);
  const today=localDate();
  const patch=(key:keyof Settings,value:string)=>setSettings(old=>settingsFrom({...old,[key]:Number(value)}));
  return <div className="space-y-4">
    <section className={panel+" space-y-4"}>
      <div><p className="text-xs font-medium text-stone-500 dark:text-stone-400">Bill forecast · {settings.days}-day period</p><p className="text-3xl font-semibold">{electric&&water?euro(electric.total+water.total):"—"}</p><p className="text-xs text-stone-500 dark:text-stone-400">{electric&&water?"Combined estimate before eco-reduction and adjustments.":"Enter usage assumptions or add two readings for each utility to estimate the combined bill."}</p></div>
      <div className="grid gap-3 sm:grid-cols-2">
        {[{title:"Electricity",cost:electric,usage:eUsage,unit:"kWh",rate:eRate,manual:manualElectricity},{title:"Water",cost:water,usage:wUsage,unit:"m³",rate:wRate,manual:manualWater}].map(x=><div key={x.title} className="rounded-xl bg-stone-50 p-3 dark:bg-white/[0.04]"><h3 className="font-semibold">{x.title}</h3><p className="text-2xl font-semibold">{x.cost?euro(x.cost.total):"—"}</p><p className="text-sm">{x.usage===null?"Not enough data":num(x.usage,2)+" "+x.unit+" assumed"}</p>{x.cost&&<p className="text-xs text-stone-500 dark:text-stone-400">Usage {euro(x.cost.consumption)} · Service {euro(x.cost.fixed)}</p>}<p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{x.manual.trim()!==""?"Manual assumption":x.rate?num(x.rate.daily,2)+" "+x.unit+"/day over "+x.rate.days+" days, ending "+formatDay(x.rate.date):"No valid reading interval"}</p>{x.rate&&x.manual.trim()===""&&Date.parse(today)-Date.parse(x.rate.date)>30*86400000&&<p className="text-xs text-amber-700 dark:text-amber-300">Last reading is over 30 days old.</p>}</div>)}
      </div>
      <details open className="rounded-xl border border-stone-200 p-3 dark:border-white/10"><summary className="cursor-pointer font-medium">Bill assumptions</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm">Billing days<select className={field} value={settings.days} onChange={e=>patch("days",e.target.value)}>{[30,60,90,180,365].map(d=><option key={d} value={d}>{d} days</option>)}</select></label>
          <label className="text-sm">People registered with ARMS<input className={field} type="number" min={0} max={20} value={settings.residents} onChange={e=>patch("residents",e.target.value)}/><span className="text-xs text-stone-500 dark:text-stone-400">0 = domestic tariff</span></label>
          <label className="text-sm">Annual electricity service fee (€)<select className={field} value={settings.electricityFee} onChange={e=>patch("electricityFee",e.target.value)}>{[65,140,195].map((fee,i)=><option key={fee} value={fee}>{["Single phase","Three phase 40A","Three phase 60A"][i]} — €{fee}</option>)}</select></label>
          <label className="text-sm">Annual water service fee (€)<input className={field} type="number" min={0} max={1000} step=".01" value={settings.waterFee} onChange={e=>patch("waterFee",e.target.value)}/></label>
          <label className="text-sm">Assumed electricity (kWh)<input className={field} type="number" min={0} step="any" value={manualElectricity} placeholder={eRate?num(eRate.daily*settings.days):"Enter usage"} onChange={e=>setManualElectricity(e.target.value)}/></label>
          <label className="text-sm">Assumed water (m³)<input className={field} type="number" min={0} step="any" value={manualWater} placeholder={wRate?num(wRate.daily*settings.days,2):"Enter usage"} onChange={e=>setManualWater(e.target.value)}/></label>
        </div>
        <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">Blank usage fields use the latest valid daily average. Defaults: two registered people, single phase, 60 days. Confirm your account. Tariff settings are remembered on this device.</p>
      </details>
      <p className="text-xs text-stone-500 dark:text-stone-400">Planning estimate using published Malta tariff bands and prorated service fees, inclusive electricity VAT. No eco-reduction, annual reconciliation, PV credits, arrears or exceptional charges. It is not a forecast of the actual invoice balance. <a className="underline" href="https://arms.com.mt/en/services/bills/bill-calculator" target="_blank" rel="noreferrer">Official ARMS calculator</a> · <a className="underline" href="https://www.rews.org.mt/consumer-information/electricity/" target="_blank" rel="noreferrer">Electricity tariffs</a> · <a className="underline" href="https://www.rews.org.mt/consumer-information/water/" target="_blank" rel="noreferrer">Water tariffs</a></p>
    </section>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm">Electricity meter<select className={field} value={eMeter} onChange={e=>setElectricityMeter(e.target.value)}>{electricMeters.length?electricMeters.map(m=><option key={m}>{m}</option>):<option value="">No meter readings</option>}</select></label>
      <label className="text-sm">Water meter<select className={field} value={wMeter} onChange={e=>setWaterMeter(e.target.value)}>{waterMeters.length?waterMeters.map(m=><option key={m}>{m}</option>):<option value="">No meter readings</option>}</select></label>
    </div>
    <div className="grid gap-3 lg:grid-cols-2"><UsageChart rows={eRows} water={false} today={today}/><UsageChart rows={wRows} water today={today}/></div>
    <p className="text-xs text-stone-500 dark:text-stone-400">Select the main billable meter for each utility. Submeters are not added automatically, avoiding double counting.</p>
  </div>;
}
