import type { ReactNode } from "react";

/** Keeps the actions people rarely need behind one button, next to the main one. */
export default function MoreActions({ label, children }: { label: string; children: ReactNode }) {
  return <details className="group min-w-0 open:flex open:flex-wrap open:gap-1.5">
    <summary aria-label={"More actions for " + label} className="nook-fill flex min-h-11 list-none items-center rounded-full px-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
      <span className="group-open:hidden">More</span><span className="hidden group-open:inline">Less</span>
    </summary>
    {children}
  </details>;
}
