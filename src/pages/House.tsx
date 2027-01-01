import { useEffect, useState } from "react";
import { CalendarDays, CheckCircle2, ChevronRight, Gauge, HousePlug, Settings, Sprout, WalletCards, Wrench, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { getUpcomingCalendarEvents } from "@/api/calendar";
import { getChores } from "@/api/chores";
import { getExpenses, getMaintenance, localDate } from "@/api/household";
import PageHeader from "@/components/PageHeader";
import { eventCoversDate } from "@/lib/calendarEvents";
import { billStatus, choreStatus, maintenanceStatus, type Status } from "@/lib/houseStatus";

type Row = { to: string; label: string; Icon: LucideIcon };
const groups: Row[][] = [
  [{ to: "/us", label: "Chores", Icon: CheckCircle2 }, { to: "/plans", label: "Calendar", Icon: CalendarDays }, { to: "/maintenance", label: "Maintenance", Icon: Wrench }],
  [{ to: "/finances", label: "Finances", Icon: WalletCards }, { to: "/utilities", label: "Utilities", Icon: Gauge }],
  [{ to: "/smart-home", label: "Smart Home", Icon: HousePlug }, { to: "/plants", label: "Plants", Icon: Sprout }],
];

/** One short list of everything about the home that is not food. */
export default function HousePage() {
  const [status, setStatus] = useState<Record<string, Status | undefined>>({});
  useEffect(() => {
    let active = true;
    const today = localDate();
    // The notes are a bonus, so a failed request only leaves its row without one.
    const show = (to: string, work: Promise<Status | undefined>) => void work.then(value => { if (active) setStatus(old => ({ ...old, [to]: value })); }).catch(() => {});
    show("/us", getChores().then(chores => choreStatus(chores, today)));
    show("/maintenance", getMaintenance().then(tasks => maintenanceStatus(tasks, today)));
    show("/finances", getExpenses().then(expenses => billStatus(expenses, today)));
    show("/plans", getUpcomingCalendarEvents().then(events => {
      const count = events.filter(event => eventCoversDate(event, today)).length;
      return count ? { text: `${count} today`, late: false } : undefined;
    }));
    return () => { active = false; };
  }, []);

  return <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-28 pt-6 sm:px-6 sm:pt-10">
    <PageHeader title="House" actions={<Link to="/settings" state={{ from: "/house" }} aria-label="Settings" className="nook-header-action"><Settings size={20} /></Link>} />
    <div className="space-y-4">
      {groups.map(rows => <ul key={rows[0].to} className="nook-card overflow-hidden">
        {rows.map(({ to, label, Icon }, index) => <li key={to}>
          <Link to={to} className="nook-row flex min-h-14 items-center gap-3 pl-4">
            <Icon size={21} strokeWidth={1.9} aria-hidden="true" className="shrink-0 text-emerald-800 dark:text-emerald-300" />
            <span className={"flex min-h-14 min-w-0 flex-1 items-center gap-2 pr-3 " + (index ? "border-t border-line" : "")}>
              <span className="min-w-0 flex-1 text-[17px]">{label}</span>
              {status[to] && <span className={"shrink-0 text-sm " + (status[to].late ? "font-medium text-red-700 dark:text-red-300" : "text-stone-500 dark:text-stone-400")}>{status[to].text}</span>}
              <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-stone-400" />
            </span>
          </Link>
        </li>)}
      </ul>)}
    </div>
  </main>;
}
