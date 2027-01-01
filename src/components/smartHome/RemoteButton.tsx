import { useEffect, useRef, type ReactNode } from "react";
import { holdAfter, repeatEvery } from "@/lib/remoteKeys";

/** One button of the TV remote. A tap sends it once; buttons in `repeatEvery` keep going while held. */
export default function RemoteButton({value,label,disabled,className,onTap,onHold,onRelease,children}:{
  value:string;label:string;disabled:boolean;className:string;
  onTap:(value:string)=>void;onHold:(value:string)=>void;onRelease:()=>void;children:ReactNode;
}){
  const button=useRef<HTMLButtonElement>(null);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const holding=useRef(false);
  // The click that follows a hold is part of the hold, not another press.
  const skipClick=useRef(false);
  const repeats=value in repeatEvery;
  const latest=useRef(onRelease);
  useEffect(()=>{latest.current=onRelease;});

  function end(){
    if(timer.current!==null){clearTimeout(timer.current);timer.current=null;}
    if(holding.current){holding.current=false;latest.current();}
  }
  function begin(){holding.current=true;skipClick.current=true;onHold(value);}

  useEffect(()=>{
    const node=button.current;
    if(!node||!repeats)return;
    // A finger that trembles while holding must not start scrolling the remote. A quick swipe still does.
    const steady=(event:TouchEvent)=>{if(holding.current&&event.cancelable)event.preventDefault();};
    node.addEventListener("touchmove",steady,{passive:false});
    return()=>node.removeEventListener("touchmove",steady);
  },[repeats]);
  useEffect(()=>{if(disabled)end();},[disabled]);
  useEffect(()=>end,[]);

  return <button ref={button} type="button" aria-label={label} disabled={disabled} className={className}
    onPointerDown={event=>{
      end();skipClick.current=false;
      if(!repeats||!event.isPrimary||event.button!==0)return;
      timer.current=setTimeout(()=>{timer.current=null;begin();},holdAfter);
    }}
    onPointerMove={event=>{
      if(timer.current===null&&!holding.current)return;
      const box=event.currentTarget.getBoundingClientRect(),edge=12;
      if(event.clientX<box.left-edge||event.clientX>box.right+edge||event.clientY<box.top-edge||event.clientY>box.bottom+edge)end();
    }}
    onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onBlur={end}
    onPointerLeave={event=>{if(event.pointerType==="mouse")end();}}
    onContextMenu={event=>{if(repeats&&(holding.current||timer.current!==null))event.preventDefault();}}
    onKeyDown={event=>{
      if(event.key!=="Enter"&&event.key!==" ")return;
      if(!event.repeat){skipClick.current=false;return;}
      // A held key repeats by itself. Without this it would send one press for each repeat.
      event.preventDefault();
      if(repeats&&!holding.current)begin();
    }}
    onKeyUp={event=>{if(event.key==="Enter"||event.key===" ")end();}}
    onClick={()=>{if(skipClick.current){skipClick.current=false;return;}onTap(value);}}>{children}</button>;
}
