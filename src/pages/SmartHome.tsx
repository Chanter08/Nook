import { ArrowLeft, HousePlug, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import ClimateCard from "@/components/smartHome/ClimateCard";
import SyncBoxCard from "@/components/smartHome/SyncBoxCard";
import TelevisionCard from "@/components/smartHome/TelevisionCard";
import { useSmartHome } from "@/hooks/useSmartHome";
import { describeSmartHome } from "@/lib/climate";

export default function SmartHomePage() {
  const { snapshot, loading, error, pending, errors, refresh, command, reload, reloading, reloadNotices, reloadCooldowns } = useSmartHome();
  const televisions = snapshot?.televisions ?? [], syncBoxes = snapshot?.syncBoxes ?? [];
  // ACs that answer come first; the ones that don't are a single line at the end.
  const devices = [...snapshot?.devices ?? []];
  const climate = (d: typeof devices[number]) => <ClimateCard key={d.entityId} device={d} disconnected={!!error} pending={pending[d.entityId]} error={errors[d.entityId]}
    onCommand={value => void command(d.entityId, value)} onReload={() => void reload(d.entityId)} reloading={!!reloading[d.entityId]} reloadWaiting={!!reloadCooldowns[d.entityId]} reloadNotice={reloadNotices[d.entityId]} />;
  const count = devices.length + televisions.length + syncBoxes.length;

  return <main className="nook-home mx-auto min-h-dvh w-full px-4 pb-32 pt-6 sm:px-6 lg:px-8">
    <header className="mb-5 flex items-center gap-3">
      <Link to="/" aria-label="Back to home" className="nook-header-action"><ArrowLeft size={20} /></Link>
      <div className="min-w-0 flex-1"><h1 className="text-2xl font-semibold text-emerald-950 dark:text-emerald-100">Smart Home</h1>
        <p className="text-sm text-stone-500 dark:text-stone-400">{snapshot && count > 0 && !error ? describeSmartHome(snapshot) : "Powered by Home Assistant"}</p></div>
      <button type="button" className="nook-header-action" aria-label="Refresh devices" onClick={() => void refresh()}><RefreshCw size={19} /></button>
    </header>
    {loading && <p role="status" className="text-sm">Connecting to Home Assistant…</p>}
    {error && <p role="alert" className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-200">{error} Controls are disabled until the connection returns.</p>}
    {snapshot && !snapshot.configured && <section className="nook-panel rounded-3xl p-5"><HousePlug size={25} className="mb-3 text-emerald-800 dark:text-emerald-300" /><h2 className="font-semibold">Connect Home Assistant</h2>
      <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">Configure the Home Assistant address and access token on your Nook server. Never enter your token into the app.</p></section>}
    {snapshot?.configured && count === 0 && !error && <p className="text-sm">No smart home devices found. Check your Home Assistant integration.</p>}
    <div className={count === 1 ? "mx-auto grid w-full max-w-[560px] gap-3" : "grid items-start gap-3 md:grid-cols-2 lg:gap-4 2xl:grid-cols-3"}>
      {devices.filter(d => d.available).map(climate)}
      {televisions.map(tv => <TelevisionCard key={tv.entityId} tv={tv} disconnected={!!error} refresh={refresh} />)}
      {syncBoxes.map(box => <SyncBoxCard key={box.entityId} box={box} disconnected={!!error} refresh={refresh} />)}
      {devices.filter(d => !d.available).map(climate)}
    </div>
  </main>;
}
