import { useState } from "react";
import { dayKey } from "@/lib/fitness";
import { readPlatesOff } from "@/lib/fitnessImport";
import type { FitnessChanges } from "@/types/fitness";

/** Brings in the log of the earlier Plates off tracker. Shows what it found before saving. */
export default function ImportLog({ changeMany }: { changeMany: (docs: Record<string, FitnessChanges>) => void }) {
  const [text, setText] = useState(""), [found, setFound] = useState<Record<string, FitnessChanges> | null>(null), [note, setNote] = useState(""), [error, setError] = useState("");
  function check() {
    setNote(""); setError("");
    try { setFound(readPlatesOff(text, dayKey())); } catch (cause) { setFound(null); setError(cause instanceof Error ? cause.message : "That log couldn't be read."); }
  }
  const dates = Object.keys(found ?? {}).filter(key => key !== "profile").sort();
  return <details className="nook-card p-4 sm:px-5">
    <summary className="flex min-h-11 items-center font-semibold">Bring in a Plates off log</summary>
    <p className="text-sm text-stone-500 dark:text-stone-400">Paste the exported log. Days you already logged here keep everything the other log doesn't have.</p>
    <textarea aria-label="Plates off log" rows={4} value={text} spellCheck={false} onChange={event => { setText(event.target.value); setFound(null); }} className="nook-field mt-3 w-full rounded-xl p-3" />
    {error && <p role="alert" className="mt-1 text-sm text-red-700 dark:text-red-300">{error}</p>}
    {found ? <div className="mt-2 flex flex-wrap items-center gap-3">
      <p className="min-w-0 flex-1 text-sm">{[found.profile && "Your targets", dates.length > 0 && `${dates.length} ${dates.length === 1 ? "day" : "days"} (${dates[0]} to ${dates.at(-1)})`].filter(Boolean).join(" and ")}.</p>
      <button type="button" onClick={() => { changeMany(found); setNote("Brought in. It now syncs like anything else you log."); setFound(null); setText(""); }} className="nook-primary min-h-11 rounded-full px-5 text-sm font-medium">Bring it in</button></div>
      : <button type="button" disabled={!text.trim()} onClick={check} className="nook-fill mt-2 min-h-11 rounded-full px-5 text-sm font-medium disabled:opacity-50">Check the log</button>}
    <p role="status" className="mt-2 text-sm">{note}</p>
  </details>;
}
