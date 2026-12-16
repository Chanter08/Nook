import { Home, Sprout } from "lucide-react";
import { getGreeting } from "@/lib/homeDashboard";

export default function HomeGreeting() {
  return <section className="nook-greeting relative isolate overflow-hidden rounded-[1.75rem] px-5 py-7 sm:px-8 sm:py-9">
    <div aria-hidden="true" className="pointer-events-none absolute -right-8 -bottom-16 h-56 w-56 rounded-full bg-emerald-200/45 dark:bg-emerald-700/15 sm:h-72 sm:w-72" />
    <div aria-hidden="true" className="pointer-events-none absolute bottom-0 right-1 h-full w-[39%] max-w-56 opacity-70 dark:opacity-40">
      <Home className="absolute bottom-4 right-6 h-[72%] w-[72%] text-emerald-700" strokeWidth={0.9} />
      <Sprout className="absolute bottom-2 left-0 h-[40%] w-[40%] text-emerald-600" strokeWidth={1.2} />
    </div>
    <div className="relative max-w-[68%] sm:max-w-[75%]">
      <p className="mb-2 text-xs font-medium text-emerald-800 dark:text-emerald-300">{new Date().toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"})}</p>
      <h1 className="text-2xl font-semibold leading-tight tracking-tight text-emerald-950 dark:text-emerald-100 sm:text-4xl">{getGreeting()}</h1>
      <p className="mt-2 text-sm text-stone-600 dark:text-stone-300 sm:text-base">Here's your home at a glance.</p>
    </div>
  </section>;
}
