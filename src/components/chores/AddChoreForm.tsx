import { useState } from "react";
import type { Chore, ChoreRecurrence, SaveChorePayload } from "@/types/chore";

interface AddChoreFormProps {
  chore?: Chore;
  members?: string[];
  onSubmit: (payload: SaveChorePayload) => Promise<void>;
  onCancel: () => void;
  onDelete?: () => void;
}

function AddChoreForm({ chore, members = [], onSubmit, onCancel, onDelete }: AddChoreFormProps) {
  const [title, setTitle] = useState(chore?.title ?? "");
  const [assignedTo, setAssignedTo] = useState(chore?.assignedTo ?? "");
  const [dueDate, setDueDate] = useState(chore?.dueDate ?? "");
  const [recurrence, setRecurrence] = useState<ChoreRecurrence>(chore?.recurrence ?? "None");
  const [saving, setSaving] = useState(false);
  // Keeps a name typed before the household existed, or of someone who has left.
  const assignees = [...new Set([...members, ...(chore?.assignedTo ? [chore.assignedTo] : [])])];

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);

    try {
      await onSubmit({ title: title.trim(), assignedTo: assignedTo.trim() || null, dueDate: dueDate || null, recurrence });
      onCancel();
    } catch {
      // The list shows the message; keep the form open so nothing typed is lost.
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} aria-label={chore ? `Edit ${chore.title}` : "Add chore"} className="nook-card mb-5 rounded-3xl p-4">
      <label className="block">
        <span className="text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">Chore</span>
        <input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} maxLength={150} placeholder="Clean the bathroom" className="nook-field mt-2 w-full rounded-2xl px-4 py-3" />
      </label>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label><span className="text-xs font-medium text-stone-500 dark:text-stone-400">Assigned to</span>{members.length > 0 ? <select value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)} className="nook-field mt-1.5 w-full rounded-2xl px-3 py-2.5"><option value="">Anyone</option>{assignees.map((name) => <option key={name}>{name}</option>)}</select>
          : <input value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)} maxLength={80} placeholder="Anyone" className="nook-field mt-1.5 w-full rounded-2xl px-3 py-2.5" />}</label>
        <label><span className="text-xs font-medium text-stone-500 dark:text-stone-400">Due</span><input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className="nook-field mt-1.5 w-full rounded-2xl px-3 py-2.5" /></label>
        <label><span className="text-xs font-medium text-stone-500 dark:text-stone-400">Repeat</span><select value={recurrence} onChange={(event) => setRecurrence(event.target.value as ChoreRecurrence)} className="nook-field mt-1.5 w-full rounded-2xl px-3 py-2.5"><option value="None">Never</option><option value="Daily">Daily</option><option value="Weekly">Weekly</option><option value="Monthly">Monthly</option></select></label>
      </div>

      <div className="mt-4 flex justify-end gap-2">
        {onDelete && <button type="button" onClick={onDelete} disabled={saving} className="mr-auto min-h-11 rounded-full px-3 text-sm font-medium text-red-700 disabled:opacity-50 dark:text-red-300">Delete</button>}
        <button type="button" onClick={onCancel} disabled={saving} className="rounded-full px-4 py-2.5 text-sm font-medium text-stone-600 transition hover:bg-fill disabled:opacity-50 dark:text-stone-300">Cancel</button>
        <button type="submit" disabled={!title.trim() || saving} className="rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-700 dark:hover:bg-emerald-600">{chore ? (saving ? "Saving..." : "Save changes") : (saving ? "Adding..." : "Add chore")}</button>
      </div>
    </form>
  );
}

export default AddChoreForm;
