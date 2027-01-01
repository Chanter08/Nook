export type SessionId = "A" | "B" | "C" | "run" | "bike" | "rest";
export type KneeState = "ok" | "sore" | "bad";
export interface Habit { id: string; n: string; off?: boolean }
/** Name, kcal and grams of protein. Short keys keep the saved documents small. */
export interface Food { n: string; k: number; p: number }
export interface Lift { kg?: number; r?: number; ok?: boolean }

export interface FitnessProfile {
  height: number; start: number; goal: number; startDate: string;
  age?: number; sex?: "m" | "f"; act: number; pace: number;
  /** Calories added or removed by check-ins, and when that last happened. */
  adj?: number; adjDate?: string;
  steps: number; knee?: boolean;
  /** A recent 5 km time in minutes, used for the running paces. */
  bench?: number;
  habits: Habit[]; foods: Food[];
}
export type PainFeel = "sharp" | "ache" | "burn" | "tight" | "throb" | "tingle";
export type PainStart = "training" | "injury" | "slow" | "unsure";
/** One sore area on one day. Never part of a shared log. */
export interface Pain {
  /** 1 to 10, or 0 once it has gone. */
  v: number; t?: PainFeel; o?: PainStart;
  /** Warning signs that were ticked, and whether a doctor or physio has since looked at it. */
  w?: string[]; c?: boolean; n?: string;
  /** Where the mark sits on the drawing, and b when that is the back view. */
  x?: number; y?: number; b?: boolean;
}
export interface FitnessDay {
  w?: number; waist?: number; steps?: number;
  h?: Record<string, boolean>;
  s?: { t?: SessionId; done?: boolean; knee?: KneeState; min?: number; km?: number; ex?: Record<string, Lift> };
  foods?: Record<string, Food>;
  /** By area, such as "knee-l". */
  pain?: Record<string, Pain>;
}
export type FitnessDays = Record<string, FitnessDay>;
export interface FitnessLog { profile: FitnessProfile; days: FitnessDays; today: string }
/** Field paths such as "s.ex.bench.kg" with their new value. Null clears the field. */
export type FitnessChanges = Record<string, unknown>;
/** Someone else in the household. Sharing is read-only and goes one way. */
export interface FitnessPerson { id: string; name: string; canSeeMine: boolean; sharesWithMe: boolean }
export interface FitnessSnapshot { user: string; profile: Partial<FitnessProfile> | null; days: FitnessDays }
