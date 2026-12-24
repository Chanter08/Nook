import type { ReactNode } from "react";
import { Power, type LucideIcon } from "lucide-react";

/** Icon, name, one line of state and the power button: the same on every device card. */
export default function DeviceHeader({ Icon, name, status, on, power, action }: {
  Icon: LucideIcon; name: ReactNode; status: string; on: boolean;
  power?: { label: string; disabled: boolean; onClick: () => void }; action?: ReactNode;
}) {
  return <header className="flex items-center gap-3">
    <span className={"flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl " + (on ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200" : "bg-stone-100 text-stone-500 dark:bg-white/[0.07] dark:text-stone-300")}><Icon size={23} aria-hidden="true" /></span>
    <div className="min-w-0 flex-1">{name}<p role="status" className="mt-0.5 break-words text-xs text-stone-500 dark:text-stone-400">{status}</p></div>
    {action}
    {power && <button type="button" aria-label={power.label} title={power.label} disabled={power.disabled} onClick={power.onClick}
      className={"flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40 " + (on
        ? "border-emerald-900 bg-emerald-900 text-white hover:bg-emerald-800 dark:border-emerald-700 dark:bg-emerald-700" : "border-stone-300 text-stone-600 hover:bg-stone-50 dark:border-white/20 dark:text-stone-300 dark:hover:bg-white/5")}><Power size={20} /></button>}
  </header>;
}
