// Rates verified against REWS and WSC on 2026-12-12.
// Period-prorated planning estimate, not ARMS's cumulative annual reconciliation.
export type Reading = { id:number; readingDate:string; reading:number };
export type Interval = { start:number; end:number; usage:number; days:number };
export type Settings = { residents:number; electricityFee:number; waterFee:number; days:number };
const day=86400000;
export const defaults: Settings={residents:2,electricityFee:65,waterFee:59,days:60};
export function intervals(rows:Reading[]):Interval[] {
  // Retain latest ID for each date; no duration is available within one day.
  const sorted=[...rows].filter(r=>Number.isFinite(r.reading)&&r.reading>=0&&Number.isFinite(Date.parse(r.readingDate))).sort((a,b)=>a.readingDate.localeCompare(b.readingDate)||a.id-b.id);
  const unique=[...new Map(sorted.map(r=>[r.readingDate,r])).values()];
  return unique.slice(1).flatMap((r,i)=>{
    const start=Date.parse(unique[i].readingDate),end=Date.parse(r.readingDate),usage=r.reading-unique[i].reading;
    return end>start&&usage>=0?[{start,end,usage,days:(end-start)/day}]:[];
  });
}
export function monthlyUsage(rows:Reading[],today:string,months=12) {
  const values=intervals(rows);const now=new Date(today+"T00:00:00Z");
  return Array.from({length:months},(_,i)=>{
    const start=Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-months+1+i,1);
    const end=Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-months+2+i,1);
    let usage=0,coveredDays=0;
    for(const interval of values){
      const overlap=Math.max(0,Math.min(end,interval.end)-Math.max(start,interval.start))/day;
      usage+=interval.usage*overlap/interval.days;coveredDays+=overlap;
    }
    return {month:new Date(start).toISOString().slice(0,7),usage:coveredDays?usage:null,coveredDays,days:(end-start)/day};
  });
}
export function latestRate(rows:Reading[]) {
  const sorted=[...rows].sort((a,b)=>b.readingDate.localeCompare(a.readingDate)||b.id-a.id);
  const latest=sorted[0];
  const previous=sorted.find(r=>r.readingDate!==latest?.readingDate);
  if(!latest||!previous||latest.reading<previous.reading)return null;
  const days=(Date.parse(latest.readingDate)-Date.parse(previous.readingDate))/day;
  return days>0?{daily:(latest.reading-previous.reading)/days,days,date:latest.readingDate}:null;
}
export function electricityCost(kwh:number,days:number,s:Settings) {
  const fraction=days/365;
  const rates=s.residents>0?[.1047,.1298,.1607,.342,.6076]:[.1365,.1673,.2023,.418,.686];
  const widths=[2000,4000,4000,10000,Infinity];
  let left=Math.max(0,kwh),consumption=0;
  widths.forEach((width,i)=>{const used=Math.min(left,width*fraction);consumption+=used*rates[i];left-=used;});
  const fixed=s.electricityFee*fraction;
  return {consumption,fixed,total:consumption+fixed};
}
export function waterCost(m3:number,days:number,s:Settings) {
  const fraction=days/365;
  const first=Math.min(Math.max(0,m3),33*Math.max(1,s.residents)*fraction);
  const consumption=first*(s.residents>0?1.3965:2.185)+Math.max(0,m3-first)*5.1395;
  const fixed=s.waterFee*fraction;
  return {consumption,fixed,total:consumption+fixed};
}
export function settingsFrom(value:unknown):Settings {
  const s=value as Partial<Settings>|null;
  const bounded=(n:unknown,min:number,max:number,fallback:number)=>typeof n==="number"&&Number.isFinite(n)&&n>=min&&n<=max?n:fallback;
  return {residents:Math.floor(bounded(s?.residents,0,20,defaults.residents)),electricityFee:bounded(s?.electricityFee,0,1000,defaults.electricityFee),waterFee:bounded(s?.waterFee,0,1000,defaults.waterFee),days:Math.floor(bounded(s?.days,1,365,defaults.days))};
}
