import { apiRequest } from "@/api/client";
import type { AddShoppingItemPayload, ShoppingCatalogSuggestion, ShoppingListResponse } from "@/types/shopping";

export function getShoppingList(signal?: AbortSignal) {
  return apiRequest<ShoppingListResponse>("/api/shopping", { signal, cache: "no-store" });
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

export function addRecipeIngredientsToShopping(recipeId: number, recipeIngredientIds: number[]) {
  return apiRequest(`/api/shopping/from-recipe/${recipeId}`, {
    method: "POST",
    body: JSON.stringify({ recipeIngredientIds })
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