import { useEffect, useState } from "react";
import { getSharedFitness } from "@/api/fitness";
import ProgressView from "@/components/fitness/ProgressView";
import { addDays, completeProfile, describeDay, showDay } from "@/lib/fitness";
import type { FitnessLog, FitnessPerson } from "@/types/fitness";

/** Someone else's log, read-only. Fetched each time and never kept on this device. */
export default function SharedLog({ person, today }: { person: FitnessPerson; today: string }) {
  const [log, setLog] = useState<FitnessLog | null>(null), [note, setNote] = useState("Loading…");
  useEffect(() => {
    let active = true;
    getSharedFitness(person.id).then(({ profile, days }) => {
      if (!active) return;
      const complete = completeProfile(profile);
      if (complete) setLog({ profile: complete, days, today }); else setNote(`${person.name} hasn't started a plan yet.`);
    }).catch(() => { if (active) setNote(`Couldn't load this log. ${person.name} may have stopped sharing it, or Nook can't be reached.`); });
    return () => { active = false; };
  }, [person.id, person.name, today]);
  if (!log) return <p role="status" className="mt-5 text-sm text-stone-500 dark:text-stone-400">{note}</p>;
  return <>
    <ProgressView log={log} />
    <section className="nook-card mt-4 p-4 sm:p-5"><h2 className="text-lg font-semibold">Last 7 days</h2>
      <ul className="mt-1 divide-y divide-line text-[15px]">{Array.from({ length: 7 }, (_, i) => addDays(today, -i)).map(key => <li key={key} className="py-2.5"><span className="font-medium">{showDay(key)}</span><span className="block text-sm text-stone-500 dark:text-stone-400">{describeDay(log, key).join(", ")}</span></li>)}</ul></section>
  </>;
}
