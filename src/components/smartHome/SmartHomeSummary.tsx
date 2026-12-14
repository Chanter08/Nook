import { AirVent, ChevronRight, HousePlug, Tv } from "lucide-react";
import { Link } from "react-router-dom";
import { useSmartHome } from "@/hooks/useSmartHome";
export default function SmartHomeSummary(){
  const {snapshot,error}=useSmartHome(30000);
  if(!snapshot&&!error)return null;
  if(snapshot&&!snapshot.configured)return null;
  const devices=snapshot?.devices.filter(d=>d.approved)??[];
  const d=devices[0];
  const televisions=snapshot?.televisions?.filter(t=>t.approved)??[];
  const tv=televisions[0];
  return <Link to="/smart-home" className="nook-panel flex min-w-0 items-center gap-3 rounded-3xl p-4 sm:p-5">
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">{d?<AirVent size={23}/>:tv?<Tv size={23}/>:<HousePlug size={23}/>}</span>
    <div className="min-w-0 flex-1"><p className="font-semibold">Smart Home</p><p className="mt-0.5 break-words text-xs text-stone-500 dark:text-stone-400">{error?"Connection unavailable":d?d.name+" · "+(!d.available?"Unavailable":d.state==="off"?"Off":d.state)+(d.currentTemperature!==null?" · "+d.currentTemperature+(d.temperatureUnit??""):"")+(devices.length+televisions.length>1?" · +"+(devices.length+televisions.length-1)+" more":""):tv?tv.name+" · "+(!tv.available?"Unavailable / off":tv.state):"Discover and approve your devices"}</p></div>
    <ChevronRight size={19} className="shrink-0 text-emerald-800 dark:text-emerald-300"/>
  </Link>;
}
