import PageHeader from "@/components/PageHeader";
import { useEffect, useMemo, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Plus } from "lucide-react";
import AddChoreForm from "@/components/chores/AddChoreForm";
import ChoreRow from "@/components/chores/ChoreRow";
import { useChores } from "@/hooks/useChores";
import { getAuthStatus } from "@/api/auth";
import { getHousehold } from "@/api/members";
import type { Chore } from "@/types/chore";

function UsPage() {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [memberNames, setMemberNames] = useState<string[]>([]);
  useEffect(() => {
    getAuthStatus().then(async status => {
      if (status.mode === "members") setMemberNames((await getHousehold()).members.map(member => member.displayName));
    }).catch(() => {});
  }, []);
  const { hash } = useLocation();
  const { chores, loading, error, actionError, busyIds, refresh, createChore, editChore, complete, restore, remove } = useChores();

  const activeChores = useMemo(() => chores.filter((chore) => !chore.isCompleted).sort((a, b) => {
    if (a.dueDate === b.dueDate) return a.title.localeCompare(b.title);
    if (a.dueDate === null) return 1;
    if (b.dueDate === null) return -1;
    return a.dueDate.localeCompare(b.dueDate);
  }), [chores]);

  const completedChores = useMemo(() => chores.filter((chore) => chore.isCompleted).sort((a, b) => (b.lastCompletedDate ?? "").localeCompare(a.lastCompletedDate ?? "")), [chores]);

  function renderChore(chore: Chore) {
    if (editingId === chore.id) return <div key={chore.id} className="p-3 pb-0"><AddChoreForm chore={chore} members={memberNames} onSubmit={(payload) => editChore(chore.id, payload)} onCancel={() => setEditingId(null)}
      onDelete={() => { if (window.confirm(`Delete "${chore.title}"?`)) void remove(chore.id); }} /></div>;
    return <ChoreRow key={chore.id} chore={chore} busy={busyIds.includes(chore.id)} onComplete={() => void complete(chore.id)} onRestore={() => void restore(chore.id)} onEdit={() => setEditingId(chore.id)} />;
  }

  // Notifications used to be on this page.
  if (hash === "#notifications") return <Navigate to="/settings#notifications" replace />;

  return (
    <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-28 pt-6 sm:px-6 sm:pt-10">
      <PageHeader title="Chores" back={{ label: "House", to: "/house" }}
        subtitle={loading || error ? undefined : activeChores.length === 0 ? "Nothing to do" : `${activeChores.length} to do`}
        actions={<button type="button" aria-label="Add chore" title="Add chore" aria-expanded={adding} onClick={() => setAdding(current => !current)} className="nook-header-action nook-primary"><Plus size={22} /></button>} />

      <section>
        {adding && <AddChoreForm members={memberNames} onSubmit={createChore} onCancel={() => setAdding(false)} />}
        {actionError && <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-400/10 dark:text-red-300">{actionError}</div>}
        {loading && <div className="nook-card rounded-3xl p-8 text-center text-sm text-stone-500 dark:text-stone-400">Loading chores...</div>}

        {!loading && error && (
          <div className="nook-card rounded-3xl p-8 text-center">
            <p className="font-medium text-stone-900 dark:text-stone-100">Couldn't load chores</p>
            <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">Nook couldn't reach the chores API.</p>
            <button type="button" onClick={() => void refresh()} className="mt-4 rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-medium text-white dark:bg-emerald-700">Try again</button>
          </div>
        )}

        {!loading && !error && activeChores.length > 0 && (
          <div className="nook-card overflow-hidden rounded-3xl">
            <div className="divide-y divide-line">
              {activeChores.map(renderChore)}
            </div>
          </div>
        )}

        {!loading && !error && completedChores.length > 0 && (
          <details className="mt-5">
            <summary className="flex min-h-11 w-fit items-center text-sm font-medium text-emerald-800 dark:text-emerald-300">Done ({completedChores.length})</summary>
            <div className="nook-card overflow-hidden rounded-3xl">
              <div className="divide-y divide-stone-200/70">
                {completedChores.map(renderChore)}
              </div>
            </div>
          </details>
        )}
      </section>
    </main>
  );
}

export default UsPage;
