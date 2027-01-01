import { muscles } from "@/lib/exerciseCatalogue";
import { oneDecimal, showDay } from "@/lib/fitness";
import { estimatedMax, fewSets, periodText, showSet, type Level, type StrengthProfile as Profile } from "@/lib/strengthProfile";

const quiet = "text-stone-500 dark:text-stone-400", more = "flex min-h-11 items-center text-sm font-medium text-emerald-800 dark:text-emerald-300";
const shown = 6;

function LevelRow({ level }: { level: Level }) {
  const { kind, recent, best, state } = level, { kg, reps } = recent.set;
  const detail = [state === "best" ? "Your best so far" : best.set !== recent.set && `Best ${showSet(kind, best.set)}, ${showDay(best.date, { month: "short", year: "numeric" })}`,
    kind === "weight" && kg && reps && reps > 1 && `Max about ${Math.round(estimatedMax(kg, reps))} kg`].filter(Boolean).join(". ");
  return <li className="py-2.5"><p className="flex items-baseline justify-between gap-3"><span className="min-w-0 break-words">{level.name}</span><span className="shrink-0 font-semibold tabular-nums">{showSet(kind, recent.set)}</span></p>
    {detail && <p className={"text-[13px] tabular-nums " + quiet}>{detail}</p>}</li>;
}

/** What someone can do, and where there is room, from their own workouts. */
export default function StrengthProfile({ profile }: { profile: Profile }) {
  const { levels, findings, sets, unknown } = profile, most = Math.max(10, ...sets?.map(x => x.perWeek) ?? []);
  return <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
    <section className="nook-card p-4 sm:p-5">
      <h2 className="text-lg font-semibold">What you can do</h2>
      <p className={"mt-1 text-sm " + quiet}>{profile.workouts.toLocaleString("en-GB")} {profile.workouts === 1 ? "workout" : "workouts"}, {periodText(profile)}. Each number is your best set in the last six weeks you trained that exercise. Max is an estimate for a single rep. Machines differ between gyms, so compare those numbers loosely.</p>
      {levels.length ? <ul className="mt-2 divide-y divide-line text-[15px]">{levels.slice(0, shown).map(level => <LevelRow key={level.key} level={level} />)}</ul> : <p className="mt-3 text-[15px]">Do an exercise twice and it shows here.</p>}
      {levels.length > shown && <details><summary className={more}>{levels.length - shown} more {levels.length - shown === 1 ? "exercise" : "exercises"}</summary>
        <ul className="divide-y divide-line text-[15px]">{levels.slice(shown).map(level => <LevelRow key={level.key} level={level} />)}</ul></details>}
    </section>
    <section className="nook-card p-4 sm:p-5">
      <h2 className="text-lg font-semibold">Room to improve</h2>
      <ul className="mt-2 divide-y divide-line">{findings.map(finding => <li key={finding.kind} className="py-2.5"><h3 className="text-[15px] font-semibold">{finding.title}</h3>{finding.lines && <ul className="mt-0.5 text-[15px] tabular-nums">{finding.lines.map(line => <li key={line}>{line}</li>)}</ul>}<p className="mt-0.5 text-[15px]">{finding.text}</p></li>)}</ul>
      {sets && <details><summary className={more}>Hard sets a week, by muscle</summary>
        <p className={"text-sm " + quiet}>The last 8 weeks up to your latest workout, at {oneDecimal(profile.perWeek)} workouts a week. Warm-ups don't count, and a muscle that only helps counts half.{unknown.length > 0 && ` Not counted: ${unknown.join(", ")}.`}</p>
        <ul className="mt-3 space-y-3 text-[15px]">{sets.map(({ muscle, perWeek }) => <li key={muscle}><p className="flex justify-between gap-3"><span>{muscles[muscle]}</span><span className="font-semibold tabular-nums">{oneDecimal(perWeek)}</span></p>
          <div aria-hidden="true" className="nook-progress mt-1"><div className={"h-full rounded-full " + (perWeek < fewSets ? "bg-amber-600 dark:bg-amber-400" : "bg-emerald-900 dark:bg-emerald-400")} style={{ width: perWeek / most * 100 + "%" }} /></div></li>)}</ul></details>}
    </section>
  </div>;
}
