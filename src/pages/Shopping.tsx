import PageHeader from "@/components/PageHeader";
import { formatDayTime } from "@/lib/dates";
import { useMemo, useState } from "react";
import { CheckCircle2, Plus, Trash2, RefreshCw } from "lucide-react";
import AddShoppingItemModal from "@/components/shopping/AddShoppingItemModal";
import ShoppingItemRow from "@/components/shopping/ShoppingItemRow";
import { useShoppingList } from "@/hooks/useShoppingList";
import type { ShoppingListItem } from "@/types/shopping";

const categoryOrder = [
  "Groceries",
  "Household",
  "Cleaning",
  "Toiletries",
  "Pets",
  "Pharmacy",
  "Other",
];

interface ShoppingGroup {
  category: string;
  items: ShoppingListItem[];
}

function groupItems(items: ShoppingListItem[]) {
  const groups = new Map<string, ShoppingListItem[]>();

  for (const item of items) {
    const category = item.category?.trim() || "Other";
    const existing = groups.get(category) ?? [];

    existing.push(item);
    groups.set(category, existing);
  }

  return Array.from(groups.entries())
    .map(([category, groupedItems]) => ({
      category,
      items: groupedItems.sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => {
      const aIndex = categoryOrder.indexOf(a.category);
      const bIndex = categoryOrder.indexOf(b.category);

      const aOrder = aIndex === -1 ? categoryOrder.length : aIndex;
      const bOrder = bIndex === -1 ? categoryOrder.length : bIndex;

      return aOrder - bOrder || a.category.localeCompare(b.category);
    });
}

function ShoppingPage() {
  const [addItemOpen, setAddItemOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ShoppingListItem | null>(null);

  const {
    shoppingList,
    offline, savedAt, pendingCount,
    loading,
    error,
    actionError,
    completingIds,
    restoringIds,
    clearingCompleted,
    refresh,
    addItem,
    editItem,
    completeItem,
    restoreItem,
    clearCompleted,
  } = useShoppingList();

  const activeGroups = useMemo(
    () => groupItems(shoppingList?.items ?? []),
    [shoppingList?.items],
  );

  return (
    <main className="mx-auto min-h-dvh w-full max-w-3xl lg:max-w-none px-4 pb-28 pt-6 sm:px-6 lg:px-8 sm:pt-10">
      <PageHeader title="Shopping"
        subtitle={!loading && !error && shoppingList ? shoppingList.itemCount === 0 ? "Nothing left to buy" : `${shoppingList.itemCount} ${shoppingList.itemCount === 1 ? "item" : "items"} left` : undefined}
        actions={<>
          <button type="button" aria-label="Refresh shopping list" title="Refresh shopping list" onClick={() => void refresh()} className="nook-header-action"><RefreshCw size={19} /></button>
          <button type="button" aria-label="Add item" title="Add item" disabled={offline || pendingCount > 0} onClick={() => setAddItemOpen(true)} className="nook-header-action nook-primary disabled:opacity-40"><Plus size={22} /></button>
        </>} />

      {shoppingList && (offline || pendingCount > 0) && (
        <div role="status" className="mb-5 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">
          <p className="font-semibold">{offline ? "Offline shopping — saved on this device" : "Synchronising shopping changes"}</p>
          <p>{savedAt ? "Last synced: " + formatDayTime(new Date(savedAt).toISOString()) : "No sync timestamp"} · {pendingCount} pending changes</p>
          <p>You can tick and undo items. Adding, editing or clearing items requires a successful sync.</p>
          <button type="button" className="mt-2 font-semibold underline" onClick={() => void refresh()}>Sync now</button>
        </div>
      )}
      {actionError && (
        <div className="mb-5 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-400/10 dark:text-red-300">
          {actionError}
        </div>
      )}

      {loading && (
        <div className="nook-card rounded-3xl p-8 text-center text-sm text-stone-500 dark:text-stone-400">
          Loading shopping list...
        </div>
      )}

      {!loading && error && (
        <div className="nook-card rounded-3xl p-8 text-center">
          <p className="font-medium text-stone-900 dark:text-stone-100">
            Couldn't load shopping
          </p>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Check your server connection (including Tailscale if needed), then try again.
          </p>

          <button
            type="button"
            onClick={() => {
              void refresh();
            }}
            className="mt-4 rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-medium text-white dark:bg-emerald-700"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && shoppingList && (
        <>
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
                To buy
              </h2>

              {shoppingList.itemCount > 0 && (
                <span className="rounded-full bg-fill px-3 py-1 text-xs font-medium text-stone-500 dark:text-stone-400">
                  {shoppingList.itemCount}
                </span>
              )}
            </div>

            {shoppingList.items.length === 0 ? (
              <div className="rounded-3xl bg-emerald-50 px-6 py-10 text-center dark:bg-emerald-400/[0.15] dark:ring-1 dark:ring-emerald-400/10">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-400">
                  <CheckCircle2 size={24} />
                </div>

                <p className="mt-4 font-medium text-stone-900 dark:text-stone-100">
                  All done
                </p>
                <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
                  There's nothing left to buy.
                </p>
              </div>
            ) : (
              <div className="grid items-start gap-6 lg:grid-cols-2 2xl:grid-cols-3">
                {activeGroups.map((group: ShoppingGroup) => (
                  <div key={group.category}>
                    <div className="mb-2 flex items-center gap-2 px-1">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                        {group.category}
                      </h3>
                      <span className="text-xs text-stone-500 dark:text-stone-400">
                        {group.items.length}
                      </span>
                    </div>

                    <div className="nook-card overflow-hidden rounded-3xl">
                      <div className="divide-y divide-line">
                        {group.items.map((item) => (
                          <ShoppingItemRow
                            key={item.id}
                            item={item}
                            busy={completingIds.includes(item.id)}
                            editDisabled={offline || pendingCount > 0}
                            onEdit={() => setEditingItem(item)}
                            onComplete={() => void completeItem(item.id)}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {shoppingList.completedItems.length > 0 && (
            <section className="mt-8">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
                    Completed
                  </h2>
                  <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                    Tap undo if you checked something by mistake.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={clearingCompleted || offline || pendingCount > 0}
                  onClick={() => void clearCompleted()}
                  className="flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-40 dark:text-red-400 dark:hover:bg-red-400/10"
                >
                  <Trash2 size={14} />
                  {clearingCompleted ? "Clearing..." : "Clear"}
                </button>
              </div>

              <div className="nook-card overflow-hidden rounded-3xl">
                <div className="divide-y divide-stone-200/70">
                  {shoppingList.completedItems.map((item) => (
                    <ShoppingItemRow
                      key={item.id}
                      item={item}
                      completed
                      busy={restoringIds.includes(item.id)}
                      editDisabled={offline || pendingCount > 0}
                      onEdit={() => setEditingItem(item)}
                      onRestore={() => void restoreItem(item.id)}
                    />
                  ))}
                </div>
              </div>
            </section>
          )}
        </>
      )}

      {editingItem && (
        <AddShoppingItemModal
          key={editingItem.id}
          initialItem={editingItem}
          onClose={() => setEditingItem(null)}
          onSubmit={payload => editItem(editingItem.id, payload)}
        />
      )}

      {addItemOpen && (
        <AddShoppingItemModal
          onClose={() => setAddItemOpen(false)}
          onSubmit={addItem}
        />
      )}
    </main>
  );
}

export default ShoppingPage;