import { apiRequest } from "@/api/client";
import type {
  DiscoverRecipeDetail,
} from "@/types/discover";

export function getDiscoverRecipe(externalId: string) {
  return apiRequest<DiscoverRecipeDetail>(
    `/api/discover/${encodeURIComponent(externalId)}`,
  );
}