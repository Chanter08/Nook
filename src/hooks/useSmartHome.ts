import { useCallback, useEffect, useRef, useState } from "react";
import { getSmartHome, sendClimateCommand, type SmartHomeSnapshot, type ClimateCommand, type SmartClimate } from "@/api/smartHome";

function requestedDevice(device:SmartClimate,command:ClimateCommand):SmartClimate {
  if(command.action==="fan_mode")return {...device,fanMode:command.mode};
  if(command.action==="swing_mode")return {...device,swingMode:command.mode};
  if(command.action==="swing_horizontal_mode")return {...device,swingHorizontalMode:command.mode};
  if(command.action==="airflow_vertical"&&device.verticalAirflow)return {...device,verticalAirflow:{...device.verticalAirflow,position:command.mode}};
  if(command.action==="airflow_horizontal"&&device.horizontalAirflow)return {...device,horizontalAirflow:{...device.horizontalAirflow,position:command.mode}};
  if(command.action==="temperature")return {...device,targetTemperature:command.temperature};
  return device;
}

export function useSmartHome(interval=10000){
  const [snapshot,setSnapshot]=useState<SmartHomeSnapshot|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState<string|null>(null);
  const [actionError,setActionError]=useState("");
  const [pending,setPending]=useState<{id:string;command:ClimateCommand}|null>(null);
  const active=useRef(false);
  const commandBusy=useRef(false);
  const inFlight=useRef<AbortController|null>(null);
  const refresh=useCallback(async()=>{
    if(!active.current||commandBusy.current||inFlight.current)return;
    const controller=new AbortController();
    inFlight.current=controller;
    try{
      const data=await getSmartHome(controller.signal);
      if(!controller.signal.aborted&&active.current){setSnapshot(data);setError("");}
    }catch(e){if(!controller.signal.aborted&&active.current)setError(e instanceof Error?e.message:"Could not refresh devices.");}
    finally{if(inFlight.current===controller)inFlight.current=null;if(active.current&&!controller.signal.aborted)setLoading(false);}
  },[]);
  useEffect(()=>{
    active.current=true;
    void refresh();
    const update=()=>{if(!document.hidden)void refresh();};
    const timer=window.setInterval(update,interval);
    window.addEventListener("focus",update);
    document.addEventListener("visibilitychange",update);
    return()=>{active.current=false;inFlight.current?.abort();inFlight.current=null;window.clearInterval(timer);window.removeEventListener("focus",update);document.removeEventListener("visibilitychange",update);};
  },[refresh,interval]);
  async function command(id:string,value:ClimateCommand){
    if(commandBusy.current||error)return;
    commandBusy.current=true;inFlight.current?.abort();inFlight.current=null;setBusy(id);setPending({id,command:value});setActionError("");
    try{
      const next=await sendClimateCommand(id,value);
      if(active.current)setSnapshot(old=>old?{...old,devices:old.devices.map(d=>d.entityId===id?next:d)}:old);
    }catch(e){if(active.current)setActionError(e instanceof Error?e.message:"Command failed. Refresh before retrying.");}
    finally{commandBusy.current=false;if(active.current){setPending(null);setBusy(null);void refresh();}}
  }
  const displayed=pending&&snapshot?{...snapshot,devices:snapshot.devices.map(d=>d.entityId===pending.id?requestedDevice(d,pending.command):d)}:snapshot;
  return {snapshot:displayed,loading,error,busy,actionError,refresh,command};
}
