import type { ShoppingListResponse } from "@/types/shopping";

export interface PendingCheck {
  completed: boolean;
  token: string;
}
export interface ShoppingSnapshot {
  list: ShoppingListResponse | null;
  savedAt: string | null;
  pending: Record<string, PendingCheck>;
}
const storageKey = "nook:shopping-offline:v1";
export const emptyShoppingSnapshot = (): ShoppingSnapshot => ({ list: null, savedAt: null, pending: {} });
export function readShoppingSnapshot(): ShoppingSnapshot {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return emptyShoppingSnapshot();
    const value = JSON.parse(raw) as ShoppingSnapshot;
    if (!value || typeof value !== "object") return emptyShoppingSnapshot();
    const pending=Object.fromEntries(Object.entries(value.pending&&typeof value.pending==="object"?value.pending:{}).filter(([id,check])=>/^\d+$/.test(id)&&check&&typeof check.completed==="boolean"&&typeof check.token==="string"));
    try{return {...value,pending,list:value.list?normalizeShoppingList(value.list):null};}
    catch{return {...emptyShoppingSnapshot(),pending};}
  } catch { return emptyShoppingSnapshot(); }
}
export function saveShoppingSnapshot(value: ShoppingSnapshot) {
  localStorage.setItem(storageKey, JSON.stringify(value));
}
export function normalizeShoppingList(list: ShoppingListResponse): ShoppingListResponse {
  if(!list||typeof list!=="object"||!Number.isInteger(list.id)||typeof list.name!=="string"||!Array.isArray(list.items)||!Array.isArray(list.completedItems)||[...list.items,...list.completedItems].some(item=>!item||!Number.isInteger(item.id)||typeof item.name!=="string"||(item.category!=null&&typeof item.category!=="string")))
    throw new Error("Nook returned an invalid shopping list response. Check the server connection.");
  const items = list.items, completedItems = list.completedItems;
  return { ...list, items, completedItems, itemCount: items.length, completedCount: completedItems.length };
}
export function applyCheck(list: ShoppingListResponse, id: number, completed: boolean): ShoppingListResponse {
  const item = [...list.items, ...list.completedItems].find(i => i.id === id);
  if (!item) return list;
  const items = list.items.filter(i => i.id !== id);
  const completedItems = list.completedItems.filter(i => i.id !== id);
  if (completed) completedItems.unshift(item);
  else items.push(item);
  return normalizeShoppingList({ ...list, items, completedItems });
}
export function removeCachedItem(list: ShoppingListResponse, id: number): ShoppingListResponse {
  return normalizeShoppingList({ ...list, items: list.items.filter(i => i.id !== id),
    completedItems: list.completedItems.filter(i => i.id !== id) });
}
export function projectedList(value: ShoppingSnapshot): ShoppingListResponse | null {
  if (!value.list) return null;
  return Object.entries(value.pending).reduce((list, [id, check]) => applyCheck(list, Number(id), check.completed), value.list);
}
