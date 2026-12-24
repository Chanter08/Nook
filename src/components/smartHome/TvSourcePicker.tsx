import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AppWindow, Apple, Camera, Cable, Check, ChevronRight, Film, Gamepad2, Grid3X3, Music, Play, Search, Speaker, Tv, X, type LucideIcon } from "lucide-react";
import { inputIcons } from "@/lib/hdmiInputs";
import { describeTvSource, tvSourceGroups, type TvSourceIcon, type TvSourceOption } from "@/lib/tvSources";

const genericIcons:Partial<Record<TvSourceIcon,LucideIcon>>={
  hdmi:Cable,playstation:Gamepad2,console:Gamepad2,tv:Tv,apple:Apple,music:Music,camera:Camera,audio:Speaker,media:Film,app:AppWindow
};
function SourceIcon({kind}:{kind:TvSourceIcon}){
  let mark:ReactNode;
  let tone="bg-stone-100 text-stone-600 dark:bg-white/10 dark:text-stone-200";
  switch(kind){
    case "netflix":tone="bg-[#171717] text-[#E50914]";mark=<span className="text-3xl font-black leading-none">N</span>;break;
    case "disney":tone="bg-[#123069] text-white";mark=<span className="text-lg font-bold italic tracking-tight">D+</span>;break;
    case "jellyfin":tone="bg-[#252039]";mark=<svg aria-hidden="true" viewBox="0 0 32 32" width="31" height="31" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M16 3 29 25H3Z" stroke="#996BE3" strokeWidth="2.8"/><path d="m16 13 6 10H10Z" fill="#58B4ED" stroke="#58B4ED" strokeWidth="1.5"/></svg>;break;
    case "go-tv":tone="bg-[#E56B19] text-white";mark=<span className="text-base font-black tracking-tight">GO</span>;break;
    case "youtube":tone="bg-[#FF0033] text-white";mark=<Play size={25} fill="currentColor"/>;break;
    case "prime":tone="bg-[#153B60] text-white";mark=<span className="text-xs font-bold tracking-tight">prime</span>;break;
    case "xbox":tone="bg-[#107C10] text-white";mark=<Gamepad2 size={26}/>;break;
    case "switch":{const SwitchIcon=inputIcons["nintendo-switch"].Icon;tone="bg-[#E60012] text-white";mark=<SwitchIcon size={28}/>;break;}
    default:{const Icon=genericIcons[kind]??AppWindow;if(kind==="playstation")tone="bg-[#173B83] text-white";mark=<Icon size={26}/>;}
  }
  return <span aria-hidden="true" className={"flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl "+tone}>{mark}</span>;
}
export default function TvSourcePicker({sources,current,disabled,busy,error,onSelect,compact=false}:{compact?:boolean;sources:string[];current:string|null;disabled:boolean;busy:boolean;error:string;onSelect:(source:string)=>Promise<boolean>}){
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const titleId=useId();
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState("");
  useEffect(()=>{
    if(!open)return;
    const previous=document.body.style.overflow;
    document.body.style.overflow="hidden";
    return()=>{document.body.style.overflow=previous;};
  },[open]);
  function show(){
    if(disabled||!sources.length)return;
    const node=dialog.current;
    if(node&&!node.open){setQuery("");node.showModal();setOpen(true);}
  }
  function close(){dialog.current?.close();}
  async function choose(source:string){
    if(disabled||busy||!sources.includes(source))return;
    if(source===current){close();return;}
    if(await onSelect(source))close();
  }
  const groups=tvSourceGroups(sources,query);
  const currentListed=current!==null&&sources.includes(current);
  const sections=[{title:"Inputs & consoles",items:groups.inputs},{title:"Apps",items:groups.apps}];
  function tile(option:TvSourceOption){
    const selected=option.source===current;
    return <button key={option.source} type="button" title={option.source} aria-label={option.source} aria-pressed={selected} disabled={disabled||busy} onClick={()=>void choose(option.source)} className={"relative flex min-h-28 min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border px-1.5 py-3 text-center transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-45 "+(selected?"border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950 dark:text-emerald-100":"border-stone-100 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-white/10 dark:bg-white/5 dark:text-stone-200 dark:hover:bg-white/10")}>
      {selected&&<span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-700 text-white"><Check size={12}/></span>}
      <SourceIcon kind={option.icon}/>
      <span className="w-full break-words text-xs font-medium leading-tight">{option.source}</span>
    </button>;
  }
  return <>
    {sources.length>0&&(compact?<button ref={trigger} type="button" aria-haspopup="dialog" aria-expanded={open} disabled={disabled||busy} onClick={show} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-emerald-800 disabled:opacity-40 dark:text-emerald-300"><Cable size={17} aria-hidden="true"/>Change input</button>:<button ref={trigger} type="button" aria-haspopup="dialog" aria-expanded={open} aria-label="Choose TV input or app" disabled={disabled||busy} onClick={show} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-stone-200 bg-white px-3 py-2 text-left transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40 dark:border-white/10 dark:bg-stone-800 dark:hover:bg-emerald-950">
      {current?<SourceIcon kind={describeTvSource(current).icon}/>:<span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200"><Grid3X3 size={23}/></span>}
      <span className="min-w-0 flex-1"><span className="block text-xs font-medium text-stone-500 dark:text-stone-400">Inputs &amp; Apps</span><span className="block truncate text-sm font-semibold">{current??"Choose source"}</span></span><ChevronRight size={18} className="shrink-0 text-stone-500 dark:text-stone-400"/>
    </button>)}
    <dialog ref={dialog} aria-labelledby={titleId} onClose={e=>{e.stopPropagation();setOpen(false);trigger.current?.focus();}} onClick={e=>{e.stopPropagation();if(e.target===e.currentTarget)close();}} className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none overflow-hidden rounded-t-[2rem] border-0 bg-white p-0 text-stone-900 shadow-2xl backdrop:bg-black/50 dark:bg-stone-900 dark:text-stone-100 sm:inset-0 sm:m-auto sm:w-[calc(100%_-_2rem)] sm:max-w-lg sm:rounded-3xl">
      <div className="flex max-h-[85dvh] flex-col">
        <header className="shrink-0 space-y-3 border-b border-stone-100 px-5 pb-4 pt-5 dark:border-white/10">
          <div className="flex items-center justify-between gap-3"><div className="min-w-0"><h2 id={titleId} className="text-xl font-semibold">Inputs &amp; Apps</h2><p className="mt-1 truncate text-xs text-stone-500 dark:text-stone-400">{current?"Currently playing: "+current:"Choose a source"}</p></div><button autoFocus type="button" aria-label="Close inputs and apps" onClick={close} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-600 dark:bg-white/10 dark:text-stone-300"><X size={20}/></button></div>
          <div className="flex items-center gap-2 rounded-xl bg-stone-100 px-3 dark:bg-white/10"><Search size={18} className="shrink-0 text-stone-500 dark:text-stone-400"/><input type="search" aria-label="Search TV inputs and apps" placeholder="Search inputs and apps" value={query} onChange={e=>setQuery(e.target.value)} className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none"/>{query&&<button type="button" aria-label="Clear search" onClick={()=>setQuery("")} className="flex h-9 w-9 items-center justify-center text-stone-500 dark:text-stone-400"><X size={16}/></button>}</div>
          {busy&&<p role="status" className="text-xs text-stone-500 dark:text-stone-400">Sending source request…</p>}
          {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-800 dark:bg-red-900/30 dark:text-red-200">{error}</p>}
          {disabled&&!busy&&<p role="status" className="text-xs text-stone-500 dark:text-stone-400">TV controls are unavailable. Reconnect or turn on the TV.</p>}
        </header>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-5">
          {current&&!currentListed&&<p className="rounded-xl bg-stone-100 p-3 text-xs text-stone-500 dark:bg-white/5 dark:text-stone-400">The active source is not in the currently reported source list.</p>}
          {sections.map(section=>section.items.length>0&&<section key={section.title} aria-label={section.title} className="space-y-2"><h3 className="text-sm font-semibold">{section.title}</h3><div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{section.items.map(tile)}</div></section>)}
          {!groups.inputs.length&&!groups.apps.length&&<p role="status" className="py-8 text-center text-sm text-stone-500 dark:text-stone-400">{sources.length?"No matching inputs or apps.":"Home Assistant is not reporting any TV sources."}</p>}
        </div>
      </div>
    </dialog>
  </>;
}
