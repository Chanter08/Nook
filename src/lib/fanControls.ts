export type FanStop = { mode: string; percent: number };
const mideaPresets: Record<string,number> = {silent:20,low:40,medium:60,high:80,full:100};
const normalize = (mode:string) => mode.trim().toLowerCase();
export function fanControls(modes:string[]) {
  const auto=modes.find(m=>normalize(m)==="auto");
  const silent=modes.find(m=>["silent","quiet"].includes(normalize(m)));
  // The documented Midea AC preset signature. Do not invent percentages for
  // other climate devices whose low/medium/high levels have unknown values.
  const midea=modes.some(m=>normalize(m)==="full")&&modes.some(m=>normalize(m)==="silent");
  const stops:FanStop[]=[];
  const other:string[]=[];
  for(const mode of modes){
    if(mode===auto||mode===silent)continue;
    const name=normalize(mode);
    const match=/^(\d{1,3})\s*%?$/.exec(name);
    const percent=match?Number(match[1]):midea?mideaPresets[name]:undefined;
    if(percent!==undefined&&percent>=0&&percent<=100)stops.push({mode,percent});
    else other.push(mode);
  }
  stops.sort((a,b)=>a.percent-b.percent);
  return {auto,silent,stops,other};
}
export function nearestFanStop(stops:FanStop[],value:number):FanStop|undefined {
  return stops.reduce<FanStop|undefined>((best,stop)=>!best||Math.abs(stop.percent-value)<Math.abs(best.percent-value)?stop:best,undefined);
}
export function fanModeLabel(mode:string){return mode.charAt(0).toUpperCase()+mode.slice(1).replaceAll("_"," ");}
