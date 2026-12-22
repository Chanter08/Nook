import type { CSSProperties } from "react";
import { meterPercent } from "@/lib/meterPercent";

export function gradientRangeStyle(value:number,min=0,max=100):CSSProperties {
  return {"--nook-meter-fill":meterPercent(value,min,max)+"%"} as CSSProperties;
}
