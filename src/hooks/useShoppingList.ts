import { useEffect, useSyncExternalStore } from "react";
import { ApiError } from "@/api/client";
import { addShoppingItem, clearCompletedShoppingItems, completeShoppingItem, getShoppingList, restoreShoppingItem } from "@/api/shopping";
import { applyCheck, normalizeShoppingList, projectedList, readShoppingSnapshot, removeCachedItem, saveShoppingSnapshot, type ShoppingSnapshot } from "@/lib/offlineShopping";
import type { AddShoppingItemPayload, ShoppingListResponse } from "@/types/shopping";

type View = {
  shoppingList: ShoppingListResponse | null;
  loading: boolean;
  error: boolean;
  actionError: string | null;
  offline: boolean;
  savedAt: string | null;
  pendingCount: number;
  completingIds: number[];
  restoringIds: number[];
  clearingCompleted: boolean;
};
let snapshot = readShoppingSnapshot();
let view: View = {
  shoppingList: projectedList(snapshot), loading: !snapshot.list, error: false,
  actionError: null, offline: true, savedAt: snapshot.savedAt,
  pendingCount: Object.keys(snapshot.pending).length,
  completingIds: [], restoringIds: [], clearingCompleted: false,
};
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function getView() { return view; }
function publish(patch: Partial<View> = {}) {
  view = { ...view, ...patch, shoppingList: projectedList(snapshot),
    savedAt: snapshot.savedAt, pendingCount: Object.keys(snapshot.pending).length };
  for (const listener of listeners) listener();
}
function persist(next: ShoppingSnapshot) {
  saveShoppingSnapshot(next);
  snapshot = next;
}
function deadline<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  // Allow mobile/Tailscale connections time to wake up and complete the request.
  const timeout = window.setTimeout(() => controller.abort(), 20000);
  return run(controller.signal).finally(() => window.clearTimeout(timeout));
}
let syncing: Promise<void> | null = null;
let mutation: Promise<unknown> | null = null;

async function sync() {
  if (mutation) return;
  publish({ loading: !snapshot.list, error: false });
  let pendingFailure: unknown = null;
  try {
    // PATCH sets an absolute completion state, so retry after an ambiguous failure is safe.
    for (const id of Object.keys(snapshot.pending)) {
      const check = snapshot.pending[id];
      if (!check) continue;
      let removed = false;
      try {
        await deadline(signal => check.completed
          ? completeShoppingItem(Number(id), signal)
          : restoreShoppingItem(Number(id), signal));
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) removed = true;
        else { pendingFailure = error; break; }
      }
      const pending = { ...snapshot.pending };
      if (pending[id]?.token === check.token) delete pending[id];
      const list = snapshot.list
        ? removed ? removeCachedItem(snapshot.list, Number(id)) : applyCheck(snapshot.list, Number(id), check.completed)
        : null;
      try { persist({ ...snapshot, list, pending }); }
      catch (error) { pendingFailure = error; break; }
      publish(removed ? { actionError: "An item was removed on the server before your change could sync." } : {});
    }
    const list = normalizeShoppingList(await deadline(getShoppingList));
    const next = { ...snapshot, list, savedAt: new Date().toISOString() };
    try { persist(next); }
    catch {
      snapshot = next;
      publish({ actionError: "This device could not save the shopping list for offline use." });
    }
    // A failed pending write must never prevent fetching the current list.
    // Keep unsent changes queued and projected locally until a later sync.
    publish({ offline: pendingFailure !== null, error: false,
      ...(pendingFailure !== null ? { actionError: "Shopping list refreshed, but some saved changes could not sync. Your changes are still queued; use Sync now to retry." } : {}) });
  } catch (error) {
    // A server outage can occur even while navigator.onLine is true.
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      publish({ offline: true, error: !snapshot.list, actionError: "Server access denied. Local changes have not been synced." });
    } else {
      const message = error instanceof Error && error.name === "AbortError"
        ? "The shopping list request timed out. Check your Nook connection and retry."
        : error instanceof Error ? error.message : "The shopping list could not be refreshed.";
      publish({ offline: true, error: !snapshot.list, actionError: message });
    }
  } finally { publish({ loading: false }); }
}
function refresh(): Promise<void> {
  if (syncing) return syncing;
  syncing = sync().finally(() => {
    syncing = null;
    if (!view.offline && Object.keys(snapshot.pending).length > 0) void refresh();
  });
  return syncing;
}
function setChecked(id: number, completed: boolean) {
  if (mutation) { publish({ actionError: "Shopping list is updating. Try again shortly." }); return; }
  if (!snapshot.list) return;
  if (![...snapshot.list.items, ...snapshot.list.completedItems].some(item => item.id === id)) return;
  try {
    persist({ ...snapshot, pending: { ...snapshot.pending,
      [id]: { completed, token: Date.now() + ":" + Math.random() } } });
    publish({ actionError: null });
    void refresh();
  } catch {
    publish({ actionError: "Couldn't save the change on this device. Your item was not changed." });
  }
}
async function completeItem(id: number) { setChecked(id, true); }
async function restoreItem(id: number) { setChecked(id, false); }
async function addItem(item: AddShoppingItemPayload) {
  await refresh();
  if (view.offline || view.pendingCount || mutation) throw new Error("Reconnect and sync your shopping list before adding items.");
  const operation = addShoppingItem(item);
  mutation = operation;
  try { await operation; }
  finally { mutation = null; }
  await refresh();
}
async function clearCompleted() {
  if (mutation) return;
  await refresh();
  if (view.offline || view.pendingCount || mutation) {
    publish({ actionError: "Reconnect and sync before clearing completed items." });
    return;
  }
  publish({ clearingCompleted: true, actionError: null });
  const operation = clearCompletedShoppingItems();
  mutation = operation;
  try { await operation; }
  catch { publish({ actionError: "Couldn't clear completed items. Refresh to check the latest list." }); }
  finally {
    mutation = null;
    publish({ clearingCompleted: false });
    await refresh();
  }
}
function clearActionError() { publish({ actionError: null }); }

export function useShoppingList() {
  const state = useSyncExternalStore(subscribe, getView, getView);
  useEffect(() => {
    void refresh();
    const reconnect = () => { void refresh(); };
    const foreground = () => { if (!document.hidden) reconnect(); };
    const interval = window.setInterval(foreground, 30000);
    window.addEventListener("online", reconnect);
    window.addEventListener("focus", reconnect);
    document.addEventListener("visibilitychange", foreground);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("online", reconnect);
      window.removeEventListener("focus", reconnect);
      document.removeEventListener("visibilitychange", foreground);
    };
  }, []);
  return { ...state, refresh, addItem, completeItem, restoreItem, clearCompleted, clearActionError };
}
