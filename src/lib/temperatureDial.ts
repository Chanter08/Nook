export function snapTemperature(value:number,min:number,max:number,step:number){
  const increment=Number.isFinite(step)&&step>0?step:1;
  const count=Math.max(0,Math.floor((max-min)/increment+1e-8));
  const index=Math.max(0,Math.min(count,Math.round((value-min)/increment)));
  return Number((min+index*increment).toFixed(6));
}
export function arcFraction(x:number,y:number,cx:number,cy:number){
  if(y>=cy)return x<cx?0:1;
  return Math.max(0,Math.min(1,(Math.atan2(y-cy,x-cx)+Math.PI)/Math.PI));
}
export function temperatureFromArc(fraction:number,min:number,max:number,step:number){
  return snapTemperature(min+Math.max(0,Math.min(1,fraction))*(max-min),min,max,step);
}
