import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Tv, Power, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Home, CornerUpLeft, Menu, Volume2, VolumeX, Plus, Minus, Play, Pause, List, Info, Grid3X3, X, Gamepad, type LucideIcon } from "lucide-react";
import { gradientRangeStyle } from "@/lib/gradientRange";
import DeviceHeader from "./DeviceHeader";
import RemoteButton from "./RemoteButton";
import TvSourcePicker from "./TvSourcePicker";
import { createRemoteKeys } from "@/lib/remoteKeys";
import { sendTelevisionCommand, type SmartTelevision, type TelevisionCommand } from "@/api/smartHome";

/** A short card with power and input. The remote opens in a sheet, with rarely used buttons folded away. */
export default function TelevisionCard({tv,disconnected,refresh}:{tv:SmartTelevision;disconnected:boolean;refresh:()=>Promise<void>}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [keypad,setKeypad]=useState(false);
  const [more,setMore]=useState(false);
  const [open,setOpen]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const titleId=useId();
  useEffect(()=>{
    if(!open)return;
    const previous=document.body.style.overflow;
    document.body.style.overflow="hidden";
    return()=>{document.body.style.overflow=previous;};
  },[open]);
  const [target,setTarget]=useState<"tv"|"android">("tv");
  const [volumeDraft,setVolumeDraft]=useState<number|null>(null);
  const [pendingVolume,setPendingVolume]=useState<{target:number}|null>(null);
  const active=useRef(false);
  const [waiting,setWaiting]=useState(false);
  const [remote]=useState(createRemoteKeys);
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
    // A button that is still on its way goes first. Anything after it is dropped.
    remote.cancel();
    active.current=true;setBusy(true);setError("");
    try{await remote.settled();await sendTelevisionCommand(tv.entityId,command);return true;}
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
  // Buttons don't lock the remote while they are sent, or holding one would end at its first press.
  async function press(value:string,signal?:AbortSignal):Promise<boolean>{
    if(active.current||locked||!(routedButtons.has(value)?navigationOn:on))return false;
    if(timer.current!==null){clearTimeout(timer.current);timer.current=null;}
    setError("");
    if(value==="VOLUMEUP"||value==="VOLUMEDOWN")setPendingVolume(null);
    const slow=setTimeout(()=>{if(mounted.current)setWaiting(true);},600);
    try{await sendTelevisionCommand(tv.entityId,{action:android&&routedButtons.has(value)?"android_button":"button",value},signal);return true;}
    catch(e){if(mounted.current&&!signal?.aborted)setError(e instanceof Error?e.message:"Remote command failed.");return false;}
    finally{
      clearTimeout(slow);
      if(mounted.current){
        setWaiting(false);
        if(timer.current!==null)clearTimeout(timer.current);
        timer.current=setTimeout(()=>{timer.current=null;void refresh();},500);
      }
    }
  }
  useEffect(()=>remote.connect(press,reason=>{
    if(reason==="slow"&&mounted.current)setError("The TV is answering slowly, so holding stopped. Tap instead.");
  }));
  useEffect(()=>{
    const stop=()=>remote.cancel(),hidden=()=>{if(document.hidden)remote.cancel();};
    window.addEventListener("blur",stop);window.addEventListener("pagehide",stop);window.addEventListener("offline",stop);
    document.addEventListener("visibilitychange",hidden);
    return()=>{stop();window.removeEventListener("blur",stop);window.removeEventListener("pagehide",stop);window.removeEventListener("offline",stop);
      document.removeEventListener("visibilitychange",hidden);};
  },[remote]);
  const base="nook-fill flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-2xl px-2 py-2 text-sm font-medium text-stone-700 active:scale-95 focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40 dark:text-stone-100 dark:hover:bg-emerald-950 [-webkit-touch-callout:none]";
  const button=(value:string,label:string,Icon?:LucideIcon,children?:ReactNode,extra="")=><RemoteButton value={value} label={label} className={base+" "+extra} disabled={locked||!(routedButtons.has(value)?navigationOn:on)} onTap={remote.tap} onHold={remote.hold} onRelease={remote.release}>{Icon&&<Icon size={20}/>}{children??(!Icon?label:null)}</RemoteButton>;
  const level=volumeDraft??pendingVolume?.target??reportedVolume??0;
  const status=busy||waiting?"Sending…":!on?tv.available?"Off":"Off or not responding":[tv.source??"On",tv.muted?"muted":reportedVolume!==null?"volume "+level+"%":""].filter(Boolean).join(" · ");
  const power={label:on?"Turn off "+tv.name:"Turn on "+tv.name,disabled:locked,onClick:()=>void send({action:on?"turn_off":"turn_on"})};
  const picker=(compact:boolean)=><TvSourcePicker compact={compact} sources={tv.supportsSources?tv.sources:[]} current={tv.source} disabled={disconnected||!tv.approved||!on} busy={busy} error={error} onSelect={source=>send({action:"source",value:source})}/>;
  const problem=error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-800 dark:bg-red-950 dark:text-red-200">{error}</p>;
  const round="rounded-full";
  if(!tv.approved)return <article className="nook-panel min-w-0 rounded-3xl p-4">
    <DeviceHeader Icon={Tv} name={<h2 className="break-words font-semibold">{tv.name}</h2>} status="Found, not approved yet" on={false}/>
    <p className="mt-3 text-xs text-stone-500 dark:text-stone-400">To control this LG webOS television, add this ID to HA_ALLOWED_ENTITIES on the server:</p><code className="mt-1 block break-all text-xs">{tv.entityId}</code>
  </article>;
  return <article className="nook-panel min-w-0 rounded-3xl px-4 pb-1.5 pt-4">
    <DeviceHeader Icon={Tv} name={<h2 className="break-words font-semibold">{tv.name}</h2>} status={status} on={on} power={power}/>
    {!open&&problem&&<div className="mt-3">{problem}</div>}
    <div className="flex flex-wrap items-center gap-x-6">
      <button type="button" aria-haspopup="dialog" aria-label={"Open remote for "+tv.name} onClick={()=>{const node=dialog.current;if(node&&!node.open){node.showModal();setOpen(true);}}} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-emerald-800 dark:text-emerald-300"><Gamepad size={17} aria-hidden="true"/>Open remote</button>
      {on&&picker(true)}
    </div>
    <dialog ref={dialog} aria-labelledby={titleId} onClose={e=>{if(e.target===e.currentTarget){remote.cancel();setOpen(false);}}} onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}} className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[94dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-[2rem] border-0 bg-white p-0 text-stone-900 shadow-2xl backdrop:bg-black/50 dark:bg-stone-900 dark:text-stone-100 sm:inset-0 sm:m-auto sm:w-[calc(100%_-_2rem)] sm:max-w-[400px] sm:rounded-3xl">
      <div className="mx-auto max-w-[400px] space-y-3 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
        <header className="flex items-center gap-2">
          <div className="min-w-0 flex-1"><h2 id={titleId} className="break-words text-lg font-semibold">{tv.name}</h2><p role="status" className="text-xs text-stone-500 dark:text-stone-400">{android&&!busy&&!waiting?"Mi Box: "+(tv.androidRemote?.available?tv.androidRemote.state:"not responding"):status}</p></div>
          {android?<button type="button" aria-label="Toggle Mi Box power" disabled={locked||!tv.androidRemote?.available} onClick={()=>void send({action:"android_button",value:"POWER"})} className={base+" h-12 w-12 shrink-0 rounded-full"}><Power size={20}/></button>
            :<button type="button" aria-label={power.label} disabled={power.disabled} onClick={power.onClick} className={base+" h-12 w-12 shrink-0 rounded-full "+(on?"!text-red-600 dark:!text-red-300":"")}><Power size={20}/></button>}
          <button type="button" autoFocus aria-label="Close remote" onClick={()=>dialog.current?.close()} className="nook-fill flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-stone-600 dark:text-stone-300"><X size={20}/></button>
        </header>
        {problem}
        {!on&&!android&&<p className="text-xs text-stone-500 dark:text-stone-400">If it doesn't turn on from here, the Home Assistant wake automation isn't set up. Use the TV's own button.</p>}
        {tv.androidRemote&&<div className="nook-segmented" role="group" aria-label="Remote target">{(["tv","android"] as const).map(mode=><button key={mode} type="button" aria-pressed={(android?"android":"tv")===mode} disabled={busy} onClick={()=>{remote.cancel();setTarget(mode);}}>{mode==="tv"?"LG TV":"Mi Box"}</button>)}</div>}
        {picker(false)}
        <div className="mx-auto grid aspect-square w-full max-w-[220px] grid-cols-3 grid-rows-3 gap-2 rounded-full bg-soft p-3">
          <div/>{button("UP","Up",ChevronUp,undefined,round)}<div/>
          {button("LEFT","Left",ChevronLeft,undefined,round)}
          {button("ENTER","OK",undefined,"OK","rounded-full !bg-emerald-900 !text-white font-semibold")}
          {button("RIGHT","Right",ChevronRight,undefined,round)}
          <div/>{button("DOWN","Down",ChevronDown,undefined,round)}<div/>
        </div>
        <div className="grid grid-cols-5 gap-2">{button("BACK","Back",CornerUpLeft)}{button("HOME","Home",Home)}{button("MENU","Settings / menu",Menu)}{button("PLAY","Play",Play)}{button("PAUSE","Pause",Pause)}</div>
        <div className="flex items-center gap-2" role="group" aria-label="TV volume">
          {button("MUTE",tv.muted?"Unmute":"Mute",tv.muted?VolumeX:Volume2,undefined,"w-12 shrink-0")}{button("VOLUMEDOWN","Volume down",Minus,undefined,"w-12 shrink-0")}
          {tv.supportsVolume&&tv.volume!==null?<input type="range" min={0} max={100} step={1} value={level} aria-label="Set television volume" disabled={locked||!on} style={gradientRangeStyle(level)} className="nook-range block h-11 min-w-0 flex-1 cursor-pointer" onChange={e=>setVolumeDraft(Number(e.target.value))} onPointerUp={e=>{const value=Number(e.currentTarget.value);void commitVolume(value);}} onPointerCancel={()=>setVolumeDraft(null)} onKeyUp={e=>{if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End","PageUp","PageDown"].includes(e.key)){const value=Number(e.currentTarget.value);void commitVolume(value);}}} onBlur={()=>setVolumeDraft(null)}/>:<span className="flex-1 text-center text-xs text-stone-500 dark:text-stone-400">Volume</span>}
          {button("VOLUMEUP","Volume up",Plus,undefined,"w-12 shrink-0")}
        </div>
        <button type="button" aria-expanded={more} onClick={()=>setMore(v=>!v)} className="flex min-h-11 w-full items-center justify-center gap-1 text-sm font-medium text-emerald-800 dark:text-emerald-300">{more?"Fewer buttons":android?"TV channels and guide":"Channels, numbers and more"}<ChevronDown size={16} aria-hidden="true" className={more?"rotate-180":""}/></button>
        {more&&<div className="space-y-2">
          <div className="grid grid-cols-3 gap-2">{button("CHANNELDOWN","Channel down",ChevronDown,"Ch")}{button("GUIDE","Guide",List,"Guide")}{button("CHANNELUP","Channel up",ChevronUp,"Ch")}</div>
          {!android&&<><div className="grid grid-cols-3 gap-2">{button("INFO","Info",Info,"Info")}{button("EXIT","Exit",X,"Exit")}{button("CC","Subtitles",undefined,"CC")}</div>
<div className="grid grid-cols-4 gap-2">{button("RED","Red",undefined,<span className="h-3 w-6 rounded-full bg-red-500"/>)}{button("GREEN","Green",undefined,<span className="h-3 w-6 rounded-full bg-emerald-500"/>)}{button("YELLOW","Yellow",undefined,<span className="h-3 w-6 rounded-full bg-yellow-400"/>)}{button("BLUE","Blue",undefined,<span className="h-3 w-6 rounded-full bg-blue-500"/>)}</div>
        <button type="button" className={base+" w-full"} aria-expanded={keypad} onClick={()=>setKeypad(v=>!v)}><Grid3X3 size={18}/>{keypad?"Hide keypad":"Number keypad"}</button>
        {keypad&&<div className="grid grid-cols-3 gap-2">{["1","2","3","4","5","6","7","8","9","DASH","0","ASTERISK"].map(value=><div key={value}>{button(value,value==="DASH"?"Dash":value==="ASTERISK"?"Asterisk":value,undefined,value==="DASH"?"–":value==="ASTERISK"?"*":value,"w-full")}</div>)}</div>}</>}
        </div>}
      </div>
    </dialog>
  </article>;
}
