import { useEffect, useSyncExternalStore } from "react";
import { shoppingDeadline } from "@/lib/shoppingDeadline";
import { ApiError } from "@/api/client";
import { addShoppingItem, clearCompletedShoppingItems, completeShoppingItem, getShoppingList, getShoppingListFallback, restoreShoppingItem, updateShoppingItem } from "@/api/shopping";
import { applyCheck, normalizeShoppingList, projectedList, readShoppingSnapshot, removeCachedItem, saveShoppingSnapshot, type ShoppingSnapshot } from "@/lib/offlineShopping";
import type { AddShoppingItemPayload, ShoppingListResponse, UpdateShoppingItemPayload } from "@/types/shopping";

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
const deadline=shoppingDeadline;
let syncing: Promise<void> | null = null;
let mutation: Promise<unknown> | null = null;
let reading: Promise<boolean> | null = null;
let writesRevision=0;

// Reads do not depend on the offline-write queue. A successful response is
// displayed immediately, even when pending writes cannot be synchronized.
function readLatest():Promise<boolean> {
  if(reading)return reading;
  const revision=writesRevision;
  publish({loading:!snapshot.list,error:false});
  reading=(async()=>{
    try{
      let response: ShoppingListResponse;
      try {
        response = await deadline(getShoppingList);
      } catch (error) {
        // Retry only transient transport failures; never retry access-denied
        // responses or mutate the server as part of a list read.
        if (error instanceof ApiError || (!(error instanceof TypeError) && !(error instanceof Error && error.name === "TimeoutError"))) throw error;
        response = await deadline(getShoppingListFallback, 18000);
      }
      const list=normalizeShoppingList(response);
      // A write completed during this read. Keep its newer local state and
      // let the next refresh reconcile; never overwrite it with an old GET.
      if(revision!==writesRevision)return false;
      const next={...snapshot,list,savedAt:new Date().toISOString()};
      let storageError=false;
      try{persist(next);}
      catch{snapshot=next;storageError=true;}
      publish({offline:false,error:false,loading:false,...(storageError?{actionError:"This device could not save the shopping list for offline use."}:Object.keys(snapshot.pending).length===0?{actionError:null}:{})});
      return true;
    }catch(error){
      const message=error instanceof ApiError&&(error.status===401||error.status===403)
        ?"Server access denied. Local changes have not been synced."
        :error instanceof Error&&error.name==="TimeoutError"
          ?"Shopping list request timed out. Check Nook's server status and retry."
          :error instanceof Error?error.message:"The shopping list could not be refreshed.";
      publish({offline:true,error:!snapshot.list,actionError:message});
      return false;
    }finally{publish({loading:false});}
  })().finally(()=>{reading=null;});
  return reading;
}
async function sync(){
  if(mutation)return;
  // Fetch before any write, even if a large queue has been restored.
  if(!await readLatest())return;
  let changed=false;
  // Re-read the queue each time so items ticked during this pass are sent too.
  // Every round either removes an entry or returns, so this always ends.
  for(let id=Object.keys(snapshot.pending)[0];id!==undefined;id=Object.keys(snapshot.pending)[0]){
    const check=snapshot.pending[id];
    let removed=false;
    try{
      await deadline(signal=>check.completed?completeShoppingItem(Number(id),signal):restoreShoppingItem(Number(id),signal),8000);
    }catch(error){
      if(error instanceof ApiError&&error.status===404)removed=true;
      else{
        publish({actionError:"The list is loaded, but saved changes could not sync. Your changes are still queued; use Sync now to retry."});
        return;
      }
    }
    writesRevision++;
    changed=true;
    const pending={...snapshot.pending};
    if(pending[id]?.token===check.token)delete pending[id];
    const list=snapshot.list?(removed?removeCachedItem(snapshot.list,Number(id)):applyCheck(snapshot.list,Number(id),check.completed)):null;
    try{persist({...snapshot,list,pending});}
    catch{publish({actionError:"Could not persist the sync result. Your saved changes remain queued."});return;}
    publish(removed?{actionError:"An item was removed on the server before your change could sync."}:{});
  }
  if(changed)await readLatest();
}
function refresh():Promise<void>{
  if(mutation)return readLatest().then(()=>{});
  if(syncing)return readLatest().then(()=>{});
  syncing=sync().finally(()=>{syncing=null;});
  return syncing;
}
// Adding, editing and clearing need an empty queue, so let a running sync finish first.
async function settle() {
  if (syncing) await syncing;
  await refresh();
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
  await settle();
  if (view.offline || view.pendingCount || mutation || syncing) throw new Error("Reconnect and sync your shopping list before adding items.");
  const operation = deadline(signal=>addShoppingItem(item,signal));
  mutation = operation;
  try { await operation; }
  catch(error) {
    if(error instanceof Error&&error.name==="TimeoutError") throw new Error("The add request timed out. Refresh the list before trying again; the server may have received it.", { cause: error });
    throw error;
  }
  finally { writesRevision++; mutation = null; void refresh(); }
}
async function editItem(id: number, item: UpdateShoppingItemPayload) {
  await settle();
  if (view.offline || view.pendingCount || mutation || syncing) throw new Error("Reconnect and sync your shopping list before editing items.");
  const operation = deadline(signal => updateShoppingItem(id, item, signal));
  mutation = operation;
  try {
    const updated = await operation;
    writesRevision++;
    if (snapshot.list) {
      const replace = (row: typeof updated) => row.id === id ? updated : row;
      const list = normalizeShoppingList({ ...snapshot.list,
        items: snapshot.list.items.map(replace), completedItems: snapshot.list.completedItems.map(replace) });
      const next = { ...snapshot, list };
      try { persist(next); }
      catch { snapshot = next; }
      publish({ actionError: null });
    }
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") throw new Error("The edit timed out. Refresh before trying again; the server may have received it.", { cause: error });
    throw error;
  } finally {
    writesRevision++;
    mutation = null;
    // Wait out any GET that started before the write, then fetch the new state.
    if (reading) await reading;
    void refresh();
  }
}
async function clearCompleted() {
  if (mutation) return;
  await settle();
  if (view.offline || view.pendingCount || mutation || syncing) {
    publish({ actionError: "Reconnect and sync before clearing completed items." });
    return;
  }
  publish({ clearingCompleted: true, actionError: null });
  const operation = deadline(clearCompletedShoppingItems);
  mutation = operation;
  try { await operation; }
  catch { publish({ actionError: "Couldn't clear completed items. Refresh to check the latest list." }); }
  finally {
    writesRevision++;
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
  return { ...state, refresh, addItem, editItem, completeItem, restoreItem, clearCompleted, clearActionError };
}
