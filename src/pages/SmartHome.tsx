import { ArrowLeft, RefreshCw, HousePlug } from "lucide-react";
import { Link } from "react-router-dom";
import { useSmartHome } from "@/hooks/useSmartHome";
import ClimateCard from "@/components/smartHome/ClimateCard";
import TelevisionRemote from "@/components/smartHome/TelevisionRemote";
import SyncBoxCard from "@/components/smartHome/SyncBoxCard";

export default function SmartHomePage(){
  const {snapshot,loading,error,busy,actionError,refresh,command,reload,reloading,reloadNotice,reloadCooldowns}=useSmartHome();
  const televisions=snapshot?.televisions??[];
  const syncBoxes=snapshot?.syncBoxes??[];
  const count=(snapshot?.devices.length??0)+televisions.length+syncBoxes.length;
  return <main className="nook-home mx-auto min-h-dvh w-full px-4 pb-32 pt-6 sm:px-6 lg:px-8">
    <header className="mb-5 flex items-center gap-3"><Link to="/" aria-label="Back to home" className="nook-header-action"><ArrowLeft size={20}/></Link><div className="min-w-0 flex-1"><h1 className="text-2xl font-semibold text-emerald-950 dark:text-emerald-100">Smart Home</h1><p className="text-sm text-stone-500 dark:text-stone-400">Powered by Home Assistant</p></div><button type="button" className="nook-header-action" aria-label="Refresh devices" disabled={busy!==null} onClick={()=>void refresh()}><RefreshCw size={19}/></button></header>
    {loading&&<p role="status" className="text-sm">Connecting to Home Assistant…</p>}
    {error&&<p role="alert" className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-200">{error} Controls are disabled until the connection returns.</p>}
    {actionError&&<p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-800 dark:bg-red-900/30 dark:text-red-200">{actionError}</p>}
    {snapshot&&!snapshot.configured&&<section className="nook-panel rounded-3xl p-5"><HousePlug size={25} className="mb-3 text-emerald-800 dark:text-emerald-300"/><h2 className="font-semibold">Connect Home Assistant</h2><p className="mt-2 text-sm text-stone-500 dark:text-stone-400">Configure the Home Assistant address and access token on your Nook server. Never enter your token into the app.</p></section>}
    {snapshot?.configured&&count===0&&!error&&<p className="text-sm">No smart home devices found. Check your Home Assistant integration.</p>}
    <div className={count===1?"mx-auto grid w-full max-w-[560px] gap-4":"grid gap-4 lg:grid-cols-2 2xl:grid-cols-3"}>{snapshot?.devices.map(d=><ClimateCard key={d.entityId} device={d} disabled={busy!==null||!!error} onCommand={c=>void command(d.entityId,c)} commandBusy={busy===d.entityId} airflowError={error||actionError} onReload={()=>void reload(d.entityId)} reloading={reloading===d.entityId} reloadDisabled={busy!==null||!!reloadCooldowns[d.entityId]} reloadNotice={reloadNotice?.id===d.entityId?reloadNotice.message:undefined}/>)}{televisions.map(tv=><TelevisionRemote key={tv.entityId} tv={tv} disconnected={!!error} refresh={refresh}/>)}{syncBoxes.map(box=><SyncBoxCard key={box.entityId} box={box} disconnected={!!error} refresh={refresh}/>)}</div>
    {busy&&!reloading&&<p role="status" className="mt-3 text-sm text-stone-500 dark:text-stone-400">Applying setting — waiting for Home Assistant confirmation…</p>}
    {snapshot?.configured&&<p className="mt-4 text-xs text-stone-500 dark:text-stone-400">Device status refreshes every 10 seconds while this page is visible. Requested AC settings are shown while confirmation is pending. TV button presses are sent once; the TV state refreshes separately.</p>}
  </main>;
}
