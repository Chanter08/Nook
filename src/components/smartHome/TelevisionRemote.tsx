import { useEffect, useRef, useState, type ReactNode } from "react";
import { Tv, Power, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Home, CornerUpLeft, Menu, Volume2, VolumeX, Plus, Minus, Play, Pause, List, Info, Grid3X3, X, type LucideIcon } from "lucide-react";
import { gradientRangeStyle } from "@/lib/gradientRange";
import TvSourcePicker from "./TvSourcePicker";
import { sendTelevisionCommand, type SmartTelevision, type TelevisionCommand } from "@/api/smartHome";

export default function TelevisionRemote({tv,disconnected,refresh}:{tv:SmartTelevision;disconnected:boolean;refresh:()=>Promise<void>}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [keypad,setKeypad]=useState(false);
  const [target,setTarget]=useState<"tv"|"android">("tv");
  const [volumeDraft,setVolumeDraft]=useState<number|null>(null);
  const [pendingVolume,setPendingVolume]=useState<{target:number}|null>(null);
  const active=useRef(false);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;if(timer.current!==null)clearTimeout(timer.current);};},[]);
  const on=tv.available&&!["off","standby"].includes(tv.state);
  const locked=disconnected||!tv.approved||busy;
  const android=target==="android"&&!!tv.androidRemote;
  const androidOn=!!tv.androidRemote?.available&&tv.androidRemote.state!=="off";
  const navigationOn=android?androidOn:on;
  const routedButtons=new Set(["HOME","MENU","BACK","UP","DOWN","LEFT","RIGHT","ENTER","PLAY","PAUSE"]);
  const reportedVolume=tv.volume===null?null:Math.round(tv.volume*100);
  // Keep the requested value visible across stale Home Assistant snapshots.
  useEffect(()=>{
    if(pendingVolume&&(reportedVolume===pendingVolume.target||!on||!tv.supportsVolume))setPendingVolume(null);
  },[pendingVolume,reportedVolume,on,tv.supportsVolume]);
  useEffect(()=>{
    if(!pendingVolume)return;
    const timeout=setTimeout(()=>{
      setPendingVolume(null);
      setError("Home Assistant did not confirm the requested volume. Showing the last reported volume.");
    },20000);
    return()=>clearTimeout(timeout);
  },[pendingVolume]);
  async function send(command:TelevisionCommand):Promise<boolean>{
    if(active.current||disconnected||!tv.approved)return false;
    if(command.action==="android_button"){
      if(!tv.androidRemote?.available||(!androidOn&&command.value!=="POWER"))return false;
    }else if(command.action!=="turn_on"&&!on)return false;
    if(timer.current!==null){clearTimeout(timer.current);timer.current=null;}
    active.current=true;setBusy(true);setError("");
    try{await sendTelevisionCommand(tv.entityId,command);return true;}
    catch(e){if(mounted.current)setError(e instanceof Error?e.message:"Remote command failed.");return false;}
    finally{active.current=false;if(mounted.current){setBusy(false);timer.current=setTimeout(()=>{timer.current=null;void refresh();},500);}}
  }
  async function commitVolume(value:number){
    if(active.current||locked||!on){setVolumeDraft(null);return;}
    const request={target:value};
    setPendingVolume(request);
    setVolumeDraft(null);
    const ok=await send({action:"volume",volume:value/100});
    if(!ok&&mounted.current)setPendingVolume(current=>current===request?null:current);
  }
  const key=(value:string)=>{
    if(!active.current&&!locked&&on&&(value==="VOLUMEUP"||value==="VOLUMEDOWN"))setPendingVolume(null);
    void send({action:android&&routedButtons.has(value)?"android_button":"button",value});
  };
  const base="flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-2 py-2 text-sm font-medium text-stone-700 transition active:scale-95 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40 dark:border-white/10 dark:bg-stone-800 dark:text-stone-100 dark:hover:bg-emerald-950";
  const button=(value:string,label:string,Icon?:LucideIcon,children?:ReactNode,extra="")=><button type="button" className={base+" "+extra} aria-label={label} disabled={locked||!(routedButtons.has(value)?navigationOn:on)} onClick={()=>key(value)}>{Icon&&<Icon size={20}/>}{children??(!Icon?label:null)}</button>;
  const level=volumeDraft??pendingVolume?.target??reportedVolume??0;
  return <article className="nook-panel min-w-0 rounded-3xl p-4 sm:p-5">
    <header className="flex items-center gap-3"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200"><Tv size={25}/></span><div className="min-w-0 flex-1"><h2 className="break-words font-semibold">{tv.name}</h2><p className="text-xs text-stone-500 dark:text-stone-400">{on?tv.source??"On":tv.available?"Off":"Off / unavailable"}</p></div><button type="button" aria-label={on?"Turn TV off":"Request TV power on"} disabled={locked} onClick={()=>void send({action:on?"turn_off":"turn_on"})} className={base+" h-12 w-12 shrink-0 rounded-full "+(on?"text-red-600":"text-emerald-700")}><Power size={22}/></button></header>
    {!tv.approved?<div className="mt-4 rounded-xl bg-stone-100 p-3 text-sm dark:bg-white/5">Approve this LG webOS television in HA_ALLOWED_ENTITIES to use the remote.<code className="mt-1 block break-all text-xs">{tv.entityId}</code></div>:<>
      {!on&&<p className="mt-3 text-xs text-stone-500 dark:text-stone-400">Power on requires the Home Assistant webOS wake automation. If not configured, turn on the TV manually.</p>}
      <div className="mx-auto mt-5 max-w-[360px] space-y-4 rounded-[1.65rem] bg-stone-100 p-4 dark:bg-stone-950/60">
        {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-800 dark:bg-red-950 dark:text-red-200">{error}</p>}
        {tv.androidRemote&&<div className="space-y-2"><div className="grid grid-cols-2 gap-2" role="group" aria-label="Remote target">{(["tv","android"] as const).map(mode=><button key={mode} type="button" aria-pressed={(android?"android":"tv")===mode} disabled={busy} onClick={()=>setTarget(mode)} className={base+((android?"android":"tv")===mode?" !border-emerald-600 !bg-emerald-100 !text-emerald-900":"")}>{mode==="tv"?"LG TV":"Mi Box"}</button>)}</div><div className="flex items-center justify-between gap-2"><span className="text-xs text-stone-500 dark:text-stone-400">Mi Box: {tv.androidRemote.available?tv.androidRemote.state:"Unavailable"} · Volume and inputs control the TV</span><button type="button" aria-label="Toggle Mi Box power" disabled={locked||!tv.androidRemote.available} onClick={()=>void send({action:"android_button",value:"POWER"})} className={base+" shrink-0"}><Power size={18}/></button></div></div>}
        <div className="grid grid-cols-3 gap-2">{button("HOME","Home",Home)}{button("MENU","Settings / menu",Menu)}{button("BACK","Back",CornerUpLeft)}</div>
        <div className="mx-auto grid aspect-square w-full max-w-[240px] grid-cols-3 grid-rows-3 gap-2 rounded-full bg-emerald-100/70 p-3 dark:bg-emerald-950/60">
          <div/>{button("UP","Up",ChevronUp,undefined,"rounded-full")}<div/>
          {button("LEFT","Left",ChevronLeft,undefined,"rounded-full")}
          {button("ENTER","OK",undefined,"OK","rounded-full !border-[#006045] !bg-[#006045] !text-white font-semibold")}
          {button("RIGHT","Right",ChevronRight,undefined,"rounded-full")}
          <div/>{button("DOWN","Down",ChevronDown,undefined,"rounded-full")}<div/>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {button("VOLUMEUP","Volume up",Plus)}{button("MUTE","Mute / unmute",tv.muted?VolumeX:Volume2)}{button("CHANNELUP","Channel up",ChevronUp)}
          <span className="text-center text-[10px] font-medium uppercase tracking-wide text-stone-500 dark:text-stone-400">Volume</span><span className="text-center text-[10px] font-medium uppercase tracking-wide text-stone-500 dark:text-stone-400">Mute</span><span className="text-center text-[10px] font-medium uppercase tracking-wide text-stone-500 dark:text-stone-400">Channel</span>
          {button("VOLUMEDOWN","Volume down",Minus)}{button("GUIDE","Guide",List)}{button("CHANNELDOWN","Channel down",ChevronDown)}
        </div>
        {tv.supportsVolume&&tv.volume!==null&&<div><div className="flex justify-between text-xs text-stone-500 dark:text-stone-400"><span>Volume</span><span>{level}%</span></div><input type="range" min={0} max={100} step={1} value={level} aria-label="Set television volume" disabled={locked||!on} style={gradientRangeStyle(level)} className="nook-range block h-11 w-full cursor-pointer" onChange={e=>setVolumeDraft(Number(e.target.value))} onPointerUp={e=>{const value=Number(e.currentTarget.value);void commitVolume(value);}} onPointerCancel={()=>setVolumeDraft(null)} onKeyUp={e=>{if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End","PageUp","PageDown"].includes(e.key)){const value=Number(e.currentTarget.value);void commitVolume(value);}}} onBlur={()=>setVolumeDraft(null)}/></div>}
        <TvSourcePicker sources={tv.supportsSources?tv.sources:[]} current={tv.source} disabled={disconnected||!tv.approved||!on} busy={busy} error={error} onSelect={source=>send({action:"source",value:source})}/>
        <div className="grid grid-cols-3 gap-2">{button("PLAY","Play",Play)}{button("PAUSE","Pause",Pause)}{!android&&button("INFO","Info",Info)}</div>
        {!android&&<><div className="grid grid-cols-2 gap-2">{button("EXIT","Exit",X,"Exit")}{button("CC","Subtitles",undefined,"CC")}</div>
        <div className="grid grid-cols-4 gap-2">{button("RED","Red",undefined,<span className="h-3 w-6 rounded-full bg-red-500"/>)}{button("GREEN","Green",undefined,<span className="h-3 w-6 rounded-full bg-emerald-500"/>)}{button("YELLOW","Yellow",undefined,<span className="h-3 w-6 rounded-full bg-yellow-400"/>)}{button("BLUE","Blue",undefined,<span className="h-3 w-6 rounded-full bg-blue-500"/>)}</div>
        <button type="button" className={base+" w-full"} aria-expanded={keypad} onClick={()=>setKeypad(v=>!v)}><Grid3X3 size={18}/>{keypad?"Hide keypad":"Number keypad"}</button>
        {keypad&&<div className="grid grid-cols-3 gap-2">{["1","2","3","4","5","6","7","8","9","DASH","0","ASTERISK"].map(value=><div key={value}>{button(value,value==="DASH"?"Dash":value==="ASTERISK"?"Asterisk":value,undefined,value==="DASH"?"–":value==="ASTERISK"?"*":value,"w-full")}</div>)}</div>}
        </>}
        <p role="status" className="text-center text-xs text-stone-500 dark:text-stone-400">{busy?"Sending…":android?"Mi Box navigation · LG TV volume and inputs":"LG webOS remote"}</p>
      </div>
    </>}
  </article>;
}
