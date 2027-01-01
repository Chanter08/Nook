import type { ReactNode } from "react";

/** The top of a tab that has sections: the section switch and the actions share one row.
    The tab bar already names the page, so its title is only read out. */
export default function SectionHeader({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return <header className="mb-5 flex items-center gap-2 sm:justify-between">
    <h1 className="sr-only">{title}</h1>
    <div className="min-w-0 flex-1 sm:max-w-md">{children}</div>
    {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
  </header>;
}
