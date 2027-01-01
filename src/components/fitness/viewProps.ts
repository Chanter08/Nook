import type { FitnessChanges, FitnessLog } from "@/types/fitness";

export interface FitnessViewProps {
  log: FitnessLog; day: string; onDay: (day: string) => void;
  /** doc is "profile" or a day. */
  change: (doc: string, changes: FitnessChanges) => void;
}
/** Opens the body, or one area that already hurts. */
export type OpenPain = (area?: string) => void;
