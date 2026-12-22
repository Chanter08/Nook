import type { ComponentType } from "react";
import { Cable, Gamepad2, Tv, MonitorPlay, Laptop, Disc3, Speaker, SatelliteDish, Apple, Film, Box } from "lucide-react";
import type { HdmiInputPreference } from "@/api/smartHome";
import NintendoSwitchIcon from "@/components/smartHome/NintendoSwitchIcon";

type InputIcon = ComponentType<{size?:number;className?:string}>;
export const inputIcons:Record<string,{label:string;Icon:InputIcon}>={
  cable:{label:"HDMI cable",Icon:Cable},gamepad:{label:"Game console",Icon:Gamepad2},"nintendo-switch":{label:"Nintendo Switch",Icon:NintendoSwitchIcon},tv:{label:"Television",Icon:Tv},
  streaming:{label:"Streaming box",Icon:MonitorPlay},computer:{label:"Computer",Icon:Laptop},
  disc:{label:"Blu-ray / DVD",Icon:Disc3},audio:{label:"Audio system",Icon:Speaker},satellite:{label:"TV receiver",Icon:SatelliteDish},
  apple:{label:"Apple device",Icon:Apple},film:{label:"Media player",Icon:Film},box:{label:"Other device",Icon:Box}
};
export function inputDisplay(source:string,preferences:HdmiInputPreference[]|undefined){
  const preference=preferences?.find(p=>p.source===source);
  return {label:preference?.label?.trim()||source,Icon:(inputIcons[preference?.icon??"cable"]??inputIcons.cable).Icon};
}
