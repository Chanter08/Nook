import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { Link } from "react-router-dom";

/** The same top of the page everywhere: an optional way back, a large title, and actions on the right. */
export default function PageHeader({ title, subtitle, back, actions }: {
  title: ReactNode; subtitle?: ReactNode; back?: { label: string; to: string }; actions?: ReactNode;
}) {
  return <header className="mb-5">
    {back && <Link to={back.to} className="-ml-1.5 mb-1 inline-flex min-h-11 items-center gap-0.5 pr-3 text-[17px] text-emerald-800 dark:text-emerald-300"><ChevronLeft size={24} aria-hidden="true" />{back.label}</Link>}
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <h1 className="nook-title min-w-0">{title}</h1>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
    {subtitle && <p className="mt-1 text-[15px] text-stone-500 dark:text-stone-400">{subtitle}</p>}
  </header>;
}
