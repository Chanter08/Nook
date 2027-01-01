import { apiRequest } from "@/api/client";
import type { FitnessChanges, FitnessPerson, FitnessSnapshot } from "@/types/fitness";

export const getFitness = (signal?: AbortSignal) => apiRequest<FitnessSnapshot>("/api/fitness", { signal, cache: "no-store" });

/** doc is "profile" or a day such as "2027-01-04". Returns the whole document after the change. */
export const changeFitness = (user: string, doc: string, set: FitnessChanges, signal?: AbortSignal) =>
  apiRequest<Record<string, unknown>>(doc === "profile" ? "/api/fitness/profile" : "/api/fitness/days/" + doc, {
    method: "PATCH", signal, body: JSON.stringify({ user, set }),
  });

export const getFitnessPeople = () => apiRequest<FitnessPerson[]>("/api/fitness/people", { cache: "no-store" });
export const getSharedFitness = (owner: string) => apiRequest<FitnessSnapshot>("/api/fitness/shared/" + owner, { cache: "no-store" });
export const shareFitness = (viewer: string, on: boolean) => apiRequest<void>("/api/fitness/shares/" + viewer, { method: on ? "PUT" : "DELETE" });
