import type { FormEvent, InputHTMLAttributes, ReactNode } from "react";

export function Field({ label, hint, ...input }: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return <label className="block text-sm font-medium">{label}
    <input {...input} className="mt-1.5 h-12 w-full rounded-2xl border border-stone-300 bg-transparent px-4 text-base font-normal outline-none focus:border-emerald-700 disabled:opacity-60 dark:border-white/15" />
    {hint && <span className="mt-1 block text-xs font-normal text-stone-500 dark:text-stone-400">{hint}</span>}
  </label>;
}

/** The full-screen card used before someone is signed in. */
export default function AuthCard({ title, text, error, busy, submitLabel, onSubmit, children, footer }: {
  title: string; text: string; error?: string; busy?: boolean; submitLabel?: string; onSubmit?: () => void; children?: ReactNode; footer?: ReactNode;
}) {
  function submit(event: FormEvent) { event.preventDefault(); if (!busy) onSubmit?.(); }
  return <main className="flex min-h-dvh items-center justify-center bg-[#f7f7f2] px-5 py-10 text-stone-900 dark:bg-stone-900 dark:text-stone-100">
    <form onSubmit={submit} className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-6 dark:border-white/10 dark:bg-[#262321]">
      <img src="/nook-mark.svg" alt="" className="h-10 w-10 dark:hidden" />
      <img src="/nook-mark-dark.svg" alt="" className="hidden h-10 w-10 dark:block" />
      <h1 className="mt-4 break-words text-2xl font-semibold">{title}</h1>
      <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">{text}</p>
      {children && <div className="mt-5 space-y-4">{children}</div>}
      {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
      {submitLabel && <button type="submit" disabled={busy} className="mt-5 h-12 w-full rounded-2xl bg-emerald-900 text-sm font-medium text-white disabled:opacity-40 dark:bg-emerald-700">{busy ? "One moment…" : submitLabel}</button>}
      {footer && <div className="mt-4 text-center text-sm">{footer}</div>}
    </form>
  </main>;
}
