export interface WorkoutSet { kind?: "warmup" | "drop" | "failure"; kg?: number; reps?: number; seconds?: number; km?: number; rpe?: number }
/** Name is what the other app called it. exerciseCatalogue.ts matches it to an exercise. */
export interface WorkoutExercise { name: string; sets: WorkoutSet[] }
/** A finished workout from another app. Start is the local time, such as "2026-10-05T18:30". */
export interface Workout { start: string; minutes?: number; title?: string; exercises: WorkoutExercise[] }
