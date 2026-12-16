import type { CSSProperties } from "react";
import { meterPercent } from "@/lib/meterPercent";

type Props={label:string;value?:number;max?:number;className?:string;valueText?:string};
/** Omit value for indeterminate loading; do not report a made-up percentage. */
export function GradientProgress({label,value,max=100,className="",valueText}:Props){
  const validMax=Number.isFinite(max)&&max>0?max:100;
  const known=value!==undefined&&Number.isFinite(value);
  const bounded=known?Math.min(validMax,Math.max(0,value!)):undefined;
  const percent=bounded===undefined?undefined:meterPercent(bounded,0,validMax);
  return <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={validMax} aria-valuenow={bounded} aria-valuetext={known?valueText:undefined} className={"nook-progress "+(known?"":"nook-progress-loading ")+className}>
    <div aria-hidden="true" className="nook-progress-fill" style={known?{width:percent+"%"}:undefined}/>
  </div>;
}
export function gradientRangeStyle(value:number,min=0,max=100):CSSProperties {
  return {"--nook-meter-fill":meterPercent(value,min,max)+"%"} as CSSProperties;
}
