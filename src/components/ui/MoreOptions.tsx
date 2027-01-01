import { useEffect, useRef, type ReactNode } from "react";

/** Folds away the settings of a form. Opens itself when a field inside stops the form from being sent. */
export default function MoreOptions({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const details = ref.current!;
    const open = () => { details.open = true; };
    details.addEventListener("invalid", open, true);
    return () => details.removeEventListener("invalid", open, true);
  }, []);
  return <details ref={ref}>
    <summary className="flex min-h-11 w-fit items-center text-sm font-medium text-emerald-800 dark:text-emerald-300">More options</summary>
    <div className="space-y-4 pb-2 pt-1">{children}</div>
  </details>;
}
