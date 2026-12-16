import { useCallback, useEffect, useRef, useState } from "react";
import { apiUrl } from "@/api/client";
import { classifyHealth, type ServerStatus } from "@/lib/serverHealth";

const statusInfo:Record<ServerStatus,{label:string;dot:string;description:string}> = {
  checking:{label:"Checking",dot:"bg-stone-400",description:"Checking Nook server"},
  online:{label:"Online",dot:"bg-emerald-500",description:"Nook server and database are responding"},
  degraded:{label:"Database down",dot:"bg-amber-500",description:"Nook responded but its database is unavailable"},
  unreachable:{label:"Offline",dot:"bg-red-500",description:"Nook could not be reached or did not return a valid health response"}
};

export default function ServerStatusIndicator(){
  const [status,setStatus]=useState<ServerStatus>("checking");
  const [latency,setLatency]=useState<number|null>(null);
  const [checking,setChecking]=useState(false);
  const active=useRef(false);
  const request=useRef<AbortController|null>(null);
  const refresh=useCallback(async()=>{
    if(!active.current||request.current)return;
    const controller=new AbortController();
    request.current=controller;
    setChecking(true);
    const start=performance.now();
    const timeout=window.setTimeout(()=>controller.abort(),8000);
    try{
      const response=await fetch(apiUrl("/health"),{cache:"no-store",signal:controller.signal,headers:{Accept:"application/json"}});
      const data:unknown=await response.json();
      const next=classifyHealth(response.status,data);
      if(active.current&&request.current===controller){
        setStatus(next);
        setLatency(next==="unreachable"?null:Math.round(performance.now()-start));
      }
    }catch{
      if(active.current&&request.current===controller){setStatus("unreachable");setLatency(null);}
    }finally{
      window.clearTimeout(timeout);
      if(request.current===controller){
        request.current=null;
        if(active.current)setChecking(false);
      }
    }
  },[]);
  useEffect(()=>{
    active.current=true;
    void refresh();
    const visible=()=>{if(!document.hidden)void refresh();};
    const interval=window.setInterval(visible,30000);
    window.addEventListener("online",visible);
    window.addEventListener("focus",visible);
    document.addEventListener("visibilitychange",visible);
    return()=>{
      active.current=false;
      request.current?.abort();
      request.current=null;
      window.clearInterval(interval);
      window.removeEventListener("online",visible);
      window.removeEventListener("focus",visible);
      document.removeEventListener("visibilitychange",visible);
    };
  },[refresh]);
  const info=statusInfo[status];
  const description=info.description+(latency===null?"":" · "+latency+" ms HTTP response")+". Tap to check again.";
  return <button type="button" aria-label={description} title={description} onClick={()=>void refresh()} className="flex shrink-0 items-center gap-1 rounded-full px-1.5 py-2 text-[10px] font-medium text-stone-500 focus-visible:outline-2 focus-visible:outline-emerald-600 dark:text-stone-400">
    <span aria-hidden="true" className={"h-2 w-2 shrink-0 rounded-full "+info.dot+(checking?" motion-safe:animate-pulse":"")}/>
    <span className="hidden sm:inline" aria-live="polite">{info.label}</span>
    <span className="sr-only sm:hidden" aria-live="polite">{info.label}</span>
  </button>;
}
