/** Normalize a finite value to its actual range; never emit invalid CSS percentages. */
export function meterPercent(value:number,min=0,max=100):number {
  if(!Number.isFinite(value)||!Number.isFinite(min)||!Number.isFinite(max)||max<=min)return 0;
  return Math.max(0,Math.min(100,(value-min)/(max-min)*100));
}
