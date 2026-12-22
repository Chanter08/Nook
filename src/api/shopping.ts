import { ApiError, apiRequest, apiUrl, sessionHeader } from "@/api/client";
import type { AddShoppingItemPayload, ShoppingCatalogSuggestion, ShoppingListResponse, ShoppingListItem, UpdateShoppingItemPayload } from "@/types/shopping";

export function getShoppingList(signal?: AbortSignal) {
  return apiRequest<ShoppingListResponse>("/api/shopping", { signal, cache: "no-store" });
}

// A separate transport for a stalled Android WebView fetch. GET is safe to
// retry and the cache-busting URL also bypasses stale intermediary responses.
export function getShoppingListFallback(signal: AbortSignal): Promise<ShoppingListResponse> {
  if (typeof XMLHttpRequest === "undefined") return getShoppingList(signal);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => { xhr.abort(); reject(new Error("Shopping request cancelled.")); };
    if (signal.aborted) { reject(new Error("Shopping request cancelled.")); return; }
    xhr.open("GET", apiUrl("/api/shopping?refresh=" + Date.now()));
    xhr.setRequestHeader("Accept", "application/json");
    for (const [name, value] of Object.entries(sessionHeader())) xhr.setRequestHeader(name, value);
    xhr.setRequestHeader("Cache-Control", "no-cache");
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new ApiError("Request failed (" + xhr.status + ").", xhr.status));
        return;
      }
      try { resolve(JSON.parse(xhr.responseText) as ShoppingListResponse); }
      catch { reject(new Error("Nook returned an invalid shopping list response.")); }
    };
    xhr.onerror = () => reject(new Error("Couldn't reach Nook's shopping service."));
    xhr.onabort = () => reject(new Error("Shopping request cancelled."));
    xhr.onloadend = () => signal.removeEventListener("abort", abort);
    signal.addEventListener("abort", abort, { once: true });
    xhr.send();
  });
}

export function updateShoppingItem(id: number, item: UpdateShoppingItemPayload, signal?: AbortSignal) {
  return apiRequest<ShoppingListItem>(`/api/shopping/items/${id}`, {
    method: "PUT", signal, body: JSON.stringify(item),
  });
}

export function searchShoppingCatalog(query: string, signal?: AbortSignal) {
    return apiRequest<ShoppingCatalogSuggestion[]>(
      `/api/shopping/catalog/search?q=${encodeURIComponent(query)}`,
      { signal }
    );
  }
export function addShoppingItem(payload: AddShoppingItemPayload, signal?:AbortSignal) {
  return apiRequest<{ id: number; name: string; merged: boolean }>("/api/shopping/items", {
    method: "POST", signal,
    body: JSON.stringify(payload)
  });
}

export function addRecipeIngredientsToShopping(recipeId: number, recipeIngredientIds: number[], servings?: number) {
  return apiRequest(`/api/shopping/from-recipe/${recipeId}`, {
    method: "POST",
    body: JSON.stringify({ recipeIngredientIds, servings })
  });
}

export function completeShoppingItem(id: number, signal?: AbortSignal) {
  return apiRequest<void>(`/api/shopping/items/${id}/complete`, {
    method: "PATCH", signal
  });
}

export function restoreShoppingItem(id: number, signal?: AbortSignal) {
  return apiRequest<void>(`/api/shopping/items/${id}/uncomplete`, {
    method: "PATCH", signal
  });
}

export function clearCompletedShoppingItems(signal?:AbortSignal) {
  return apiRequest<{ deleted: number }>("/api/shopping/completed", {
    method: "DELETE", signal
  });
}