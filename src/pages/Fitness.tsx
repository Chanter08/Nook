import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getFitnessPeople } from "@/api/fitness";
import PageHeader from "@/components/PageHeader";
import SectionHeader from "@/components/SectionHeader";
import { SlidersHorizontal } from "lucide-react";
import PainView from "@/components/fitness/PainView";
import PlanView from "@/components/fitness/PlanView";
import ProgressView from "@/components/fitness/ProgressView";
import SetupForm from "@/components/fitness/SetupForm";
import SharedLog from "@/components/fitness/SharedLog";
import TodayView from "@/components/fitness/TodayView";
import TrainingView from "@/components/fitness/TrainingView";
import { useFitness } from "@/hooks/useFitness";
import type { FitnessPerson } from "@/types/fitness";

const views = [["today", "Today"], ["training", "Training"], ["progress", "Progress"]] as const;

export default function FitnessPage() {
  const [params, setParams] = useSearchParams();
  const pain = params.get("view") === "pain", onPain = (from: "today" | "training", area?: string) => setParams({ view: "pain", from, ...(area ? { area } : {}) });
  const planning = params.get("view") === "plan", view = views.find(([key]) => key === params.get("view"))?.[0] ?? "today";
  const { status, log, today, offline, pendingCount, error, change, changeMany, refresh } = useFitness();
  // Empty means today, so a page left open overnight moves on by itself.
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked ?? today, onDay = (next: string) => setPicked(next >= today ? null : next);
  const [people, setPeople] = useState<FitnessPerson[] | null>(null), [viewing, setViewing] = useState<string | null>(null);
  useEffect(() => { if (status === "ready") getFitnessPeople().then(setPeople).catch(() => {}); }, [status, offline]);
  const sharers = people?.filter(person => person.sharesWithMe) ?? [], other = sharers.find(person => person.id === viewing);
  // The sections belong to your own log once it is set up.
  const own = status === "ready" && !other && log, sections = own && !pain && !planning;

  const problem = "nook-card mt-5 max-w-xl p-5";
  return <main className="mx-auto min-h-dvh w-full max-w-5xl px-4 pb-32 pt-6 sm:px-6 sm:pt-10">
    {sections ? <SectionHeader title="Fitness" actions={<Link to="/fitness?view=plan" aria-label="Targets and plan" title="Targets and plan" className="nook-header-action"><SlidersHorizontal size={20} /></Link>}>
        <div role="group" aria-label="Fitness view" className="nook-segmented">
          {views.map(([key, label]) => <button key={key} type="button" aria-pressed={view === key} onClick={() => setParams(key === "today" ? {} : { view: key }, { replace: true })}>{label}</button>)}
        </div>
      </SectionHeader>
      : own && pain ? <h1 className="sr-only">Pain</h1>
      : own ? <PageHeader title="Targets and plan" back={{ label: "Fitness", to: "/fitness" }} />
      : <PageHeader title="Fitness" subtitle={other ? `${other.name}’s log. You can look, not change` : undefined} />}
    {(offline || error) && status === "ready" && <div role="status" className="mb-3 flex items-center justify-between gap-3 rounded-2xl bg-amber-50 py-1.5 pl-4 pr-1.5 text-sm text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">
      <p className="py-1.5">{error ?? (pendingCount ? "You're offline. Your changes are safe on this device and will be sent when Nook can be reached." : "You're offline. You can keep logging.")}</p>
      <button type="button" onClick={refresh} className="min-h-11 shrink-0 px-3 font-semibold">Try again</button></div>}

    {status === "loading" && <p role="status" className="mt-6 text-sm text-stone-500 dark:text-stone-400">Loading your log…</p>}
    {status === "needsLogin" && <div className={problem}><p className="font-medium">Fitness needs your own login</p><p className="mt-1 text-sm text-stone-500 dark:text-stone-400">Your weight and workouts are private, so Nook has to know who you are. Set up your household first; everything already in Nook stays.</p>
      <Link to="/household" className="nook-primary mt-4 inline-flex min-h-11 items-center rounded-full px-5 text-sm font-medium">Set up your household</Link></div>}
    {status === "unavailable" && <div role="alert" className={problem}><p className="font-medium">Couldn't load your fitness log</p><p className="mt-1 text-sm text-stone-500 dark:text-stone-400">Open it once while connected to Nook. After that it also works offline on this device.</p>
      <button type="button" onClick={refresh} className="nook-primary mt-4 min-h-11 rounded-full px-5 text-sm font-medium">Try again</button></div>}
    {status === "ready" && sharers.length > 0 && !(own && (pain || planning)) && <div role="group" aria-label="Whose log" className="mb-3 flex flex-wrap gap-2">
      {[{ id: null, name: "You" }, ...sharers].map(person => <button key={person.id ?? "me"} type="button" aria-pressed={(other?.id ?? null) === person.id} onClick={() => setViewing(person.id)}
        className={"min-h-11 max-w-full truncate rounded-full px-5 text-sm font-medium " + ((other?.id ?? null) === person.id ? "nook-primary" : "nook-fill")}>{person.name}</button>)}</div>}
    {status === "ready" && other && <SharedLog key={other.id} person={other} today={today} />}
    {status === "ready" && !other && !log && <SetupForm changeMany={changeMany} />}
    {status === "ready" && !other && log && pain && <PainView log={log} change={change} area={params.get("area")} back={params.get("from") === "training" ? "training" : "today"} />}
    {own && !pain && <>
      {planning ? <PlanView log={own} day={today} onDay={onDay} change={change} changeMany={changeMany} people={people} onPeople={setPeople} /> : view === "today" ? <TodayView log={log} day={day} onDay={onDay} change={change} onPain={area => onPain("today", area)} /> : view === "training" ? <TrainingView log={log} day={day} onDay={onDay} change={change} onPain={area => onPain("training", area)} />
        : <ProgressView log={own} change={change} />}
    </>}
  </main>;
}
