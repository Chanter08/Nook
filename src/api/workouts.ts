import { apiRequest } from "@/api/client";
import type { Workout } from "@/types/workouts";

/** Workouts brought in from another app. They stay on the server and are never kept on this device. */
export const getWorkouts = () => apiRequest<{ user: string; workouts: Workout[] }>("/api/fitness/workouts", { cache: "no-store" }).then(x => x.workouts);
/** In parts, because a few years of training is a lot for one request. Sending the same workout again replaces it. */
export async function importWorkouts(user: string, workouts: Workout[]) {
  for (let i = 0; i < workouts.length; i += 200) await apiRequest<void>("/api/fitness/workouts", { method: "PUT", body: JSON.stringify({ user, workouts: workouts.slice(i, i + 200) }) });
}
export const removeWorkouts = (user: string) => apiRequest<void>("/api/fitness/workouts?user=" + user, { method: "DELETE" });
