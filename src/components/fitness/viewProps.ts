import type { FitnessChanges, FitnessLog } from "@/types/fitness";

export interface FitnessViewProps {
  log: FitnessLog; day: string; onDay: (day: string) => void;
  /** doc is "profile" or a day. */
  change: (doc: string, changes: FitnessChanges) => void;
}
