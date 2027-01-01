import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Search, X } from "lucide-react";
import { exerciseById, muscles } from "@/lib/exerciseCatalogue";
import { drawingId, exerciseGuides, findGuides, guideName, videoSearch } from "@/lib/exerciseGuides";

// Part of the build, so the service worker stores them with the app and they open without signal.
const drawings = import.meta.glob<string>("@/assets/exercises/*.webp", { eager: true, query: "?url", import: "default" });
const drawingOf = (id: string) => drawings[`/src/assets/exercises/${drawingId(id)}.webp`];

const listText = new Intl.ListFormat("en-GB");
const quiet = "text-stone-500 dark:text-stone-400", heading = "mt-6 text-[17px] font-semibold", link = "text-emerald-800 dark:text-emerald-300";
const round = "nook-fill flex h-11 w-11 shrink-0 items-center justify-center rounded-full";

function Guide({ id, knee, onOpen }: { id: string; knee: boolean; onOpen: (id: string) => void }) {
  const guide = exerciseGuides[id], exercise = exerciseById(id), drawing = drawingOf(id), labels = guide.labels ?? ["Start", "Halfway"];
  const names = (list: (keyof typeof muscles)[] = []) => listText.format(list.map(x => muscles[x].toLowerCase())), helps = names(exercise?.helps);
  const kneeNote = knee && guide.knee ? <section className={"mt-5 rounded-2xl p-4 " + (guide.knee.skip ? "bg-red-50 text-red-900 dark:bg-red-400/10 dark:text-red-200" : "bg-amber-50 text-amber-900 dark:bg-amber-400/10 dark:text-amber-200")}>
    <h3 className="font-semibold">{guide.knee.skip ? "Skip this one for your knee" : "For your knee"}</h3>
    <p className="mt-1 text-[15px]">{guide.knee.text}</p>
    {guide.knee.instead && <button type="button" onClick={() => onOpen(guide.knee!.instead!)} className="-mb-2 mt-1 inline-flex min-h-11 items-center gap-1 text-left text-[15px] font-semibold underline underline-offset-4">See {guideName(guide.knee.instead)}</button>}
  </section> : null;

  return <>
    {exercise && <p className={"text-[15px] " + quiet}>Works your {names(exercise.main)}{helps && `, with help from ${helps}`}.</p>}
    {guide.knee?.skip && kneeNote}
    {drawing && <figure className="mt-4">
      <img src={drawing} alt={`Drawing of ${guideName(id)} in two positions: ${labels[0].toLowerCase()} and ${labels[1].toLowerCase()}.`} className="mx-auto h-auto max-h-72 w-full object-contain dark:mix-blend-screen dark:invert" />
      <div aria-hidden="true" className={"mt-1 grid grid-cols-2 text-center text-[13px] font-medium " + quiet}><span>{labels[0]}</span><span>{labels[1]}</span></div>
      {guide.drawing && <figcaption className={"mt-2 text-sm " + quiet}>{guide.drawing}</figcaption>}
    </figure>}
    <h3 className={heading}>Set up</h3><p className="mt-1">{guide.setup}</p>
    {exercise?.pair && <p className={"mt-1 text-[15px] " + quiet}>Log the weight of one dumbbell, not both.</p>}
    <h3 className={heading}>Do it</h3>
    <ol className="mt-1 list-decimal space-y-2 pl-6 marker:font-semibold marker:text-emerald-800 dark:marker:text-emerald-300">{guide.steps.map(step => <li key={step} className="pl-1">{step}</li>)}</ol>
    <h3 className={heading}>Where you feel it</h3><p className="mt-1">{guide.feel}</p>
    <h3 className={heading}>Avoid</h3>
    <ul className="mt-1 list-disc space-y-1.5 pl-6 marker:text-stone-400">{guide.avoid.map(mistake => <li key={mistake} className="pl-1">{mistake}</li>)}</ul>
    {!guide.knee?.skip && kneeNote}
    <p className={"mt-6 text-sm " + quiet}>New to it? Do one light set of 10 first. Stop if you feel sharp pain.</p>
    <a href={videoSearch(id)} target="_blank" rel="noreferrer" className="nook-fill mt-3 flex min-h-12 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium">Find a video on YouTube<ExternalLink size={17} aria-hidden="true" /></a>
    {drawing && <p className={"mt-4 text-[13px] " + quiet}>Drawing: {["plank", "hip", "crow", "pallof"].includes(drawingId(id)) ? "made for Nook." : <><a href="https://github.com/everkinetic/data" target="_blank" rel="noreferrer" className="underline underline-offset-2">Everkinetic</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="underline underline-offset-2">CC BY-SA 4.0</a>, resized and paired.</>}</p>}
  </>;
}

function Library({ knee, onOpen }: { knee: boolean; onOpen: (id: string) => void }) {
  const [query, setQuery] = useState(""), groups = findGuides(query), count = groups.reduce((sum, group) => sum + group.ids.length, 0);
  return <>
    <label className="nook-field sticky top-0 z-10 flex h-12 items-center gap-2 rounded-xl !bg-stone-100 px-3 focus-within:outline-[var(--nook-tint)] dark:!bg-stone-800">
      <Search size={19} aria-hidden="true" className={"shrink-0 " + quiet} />
      <input type="search" aria-label="Search exercises" placeholder="Name or muscle, like row or chest" autoComplete="off" enterKeyHint="search" value={query} onChange={event => setQuery(event.target.value)}
        className="h-full min-w-0 flex-1 bg-transparent text-base outline-none [&::-webkit-search-cancel-button]:grayscale placeholder:text-stone-500 dark:placeholder:text-stone-400" />
    </label>
    <p role="status" className="sr-only">{query ? `${count} ${count === 1 ? "exercise" : "exercises"} found` : ""}</p>
    {!count && <div className="mt-6"><p className="font-medium">No guide for “{query.trim()}”</p><p className={"mt-1 text-[15px] " + quiet}>Try a shorter word, such as press, row or curl.</p></div>}
    {groups.map(group => <section key={group.muscle} className="mt-5">
      <h3 className={"text-[15px] font-semibold " + quiet}>{muscles[group.muscle]}</h3>
      <ul className="divide-y divide-line">{group.ids.map(id => <li key={id}>
        <button type="button" onClick={() => onOpen(id)} className="flex min-h-12 w-full items-center gap-3 py-2 text-left">
          <span className="min-w-0 flex-1">{guideName(id)}{knee && exerciseGuides[id].knee?.skip && <span className="block text-[13px] text-red-700 dark:text-red-300">Skip for your knee</span>}</span>
          <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-stone-400" /></button></li>)}</ul>
    </section>)}
  </>;
}

/** Shows the list, or one guide on top of it. The list stays in place underneath, with its search and scroll position. */
export default function ExerciseGuides({ shown, fromList, knee, onOpen, onBack, onClose }: {
  /** The exercise, or "list". */
  shown: string; fromList: boolean; knee: boolean; onOpen: (id: string) => void; onBack: () => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null), title = useRef<HTMLHeadingElement>(null), titleId = useId();
  const guide = Object.hasOwn(exerciseGuides, shown) ? shown : null;
  // A layout effect closes the dialog before React removes it, so focus returns to the button that opened it.
  useLayoutEffect(() => {
    const node = dialog.current!, scroll = document.body.style.overflow;
    node.showModal(); document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = scroll; node.close(); };
  }, []);
  useEffect(() => { title.current?.focus(); }, [shown]);

  return <dialog ref={dialog} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    className="fixed inset-x-0 bottom-0 top-auto m-0 h-[92dvh] max-h-none w-full max-w-none overflow-hidden rounded-t-[1.75rem] border-0 bg-white p-0 text-stone-900 backdrop:bg-black/50 dark:bg-stone-900 dark:text-stone-100 sm:inset-0 sm:m-auto sm:h-[min(88dvh,52rem)] sm:max-w-xl sm:rounded-3xl">
    <div className="flex h-full flex-col">
      <header className="flex items-start gap-3 px-5 pb-3 pt-4">
        {guide && fromList && <button type="button" onClick={onBack} aria-label="Back" className={round + " -ml-1"}><ChevronLeft size={22} aria-hidden="true" /></button>}
        <h2 ref={title} id={titleId} tabIndex={-1} className="min-w-0 flex-1 self-center text-[22px] font-bold leading-tight tracking-tight outline-none">{guide ? guideName(guide) : "Exercise guides"}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className={round}><X size={20} aria-hidden="true" /></button>
      </header>
      {(fromList || !guide) && <div hidden={guide !== null} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[calc(2rem+env(safe-area-inset-bottom))]"><Library knee={knee} onOpen={onOpen} /></div>}
      {guide && <div key={guide} tabIndex={0} role="region" aria-labelledby={titleId} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[calc(2rem+env(safe-area-inset-bottom))] text-[17px] leading-relaxed outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--nook-tint)]">
        <Guide id={guide} knee={knee} onOpen={onOpen} />
        {!fromList && <button type="button" onClick={() => onOpen("list")} className={"mt-4 min-h-11 text-[15px] font-medium " + link}>See all exercises</button>}
      </div>}
    </div>
  </dialog>;
}
