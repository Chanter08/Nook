import { useId, useState } from "react";
import { limits, parseNumber, whole, type LimitName } from "@/lib/fitness";

interface Props {
  label: string; name: LimitName; value: number | undefined; onSave: (value: number | null) => void;
  /** Whole numbers bring up the plain number pad. */
  integer?: boolean; required?: boolean; large?: boolean; hint?: string; className?: string;
  parse?: (text: string) => number | undefined; show?: (value: number) => string; accessibleLabel?: string;
}
/** Saves when you leave the field or press Enter, so there is no save button to forget at the gym. */
export default function NumberField({ label, name, value, onSave, integer, required, large, hint, className = "", parse = parseNumber, show = String, accessibleLabel }: Props) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  function commit() {
    if (draft === null) return;
    const text = draft.trim(), [min, max] = limits[name];
    if (!text && !required) { setError(""); setDraft(null); if (value !== undefined) onSave(null); return; }
    const number = parse(integer ? text.replace(/[\s,]/g, "") : text);
    if (number === undefined || number < min || number > max || (integer && !Number.isInteger(number))) {
      setError(`Enter ${integer ? "a whole number" : "a number"} from ${whole(min)} to ${whole(max)}.`);
      return;
    }
    setError(""); setDraft(null);
    if (number !== value) onSave(number);
  }
  return <div className={"min-w-0 " + className}>
    <label htmlFor={id} className="block truncate text-[13px] font-medium text-stone-500 dark:text-stone-400">{label}</label>
    <input id={id} aria-label={accessibleLabel} inputMode={integer ? "numeric" : "decimal"} autoComplete="off" enterKeyHint="done" value={draft ?? (value === undefined ? "" : show(value))}
      aria-invalid={error ? true : undefined} aria-describedby={error || hint ? id + "-note" : undefined}
      onChange={event => setDraft(event.target.value)} onBlur={commit} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }}
      className={"nook-field mt-1 w-full rounded-xl px-3 tabular-nums " + (large ? "h-14 !text-[22px] font-semibold" : "h-12 font-medium")} />
    {(error || hint) && <p id={id + "-note"} role={error ? "alert" : undefined} className={"mt-1 text-xs " + (error ? "text-red-700 dark:text-red-300" : "text-stone-500 dark:text-stone-400")}>{error || hint}</p>}
  </div>;
}
