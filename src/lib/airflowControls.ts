export type AirflowAxis = "vertical" | "horizontal";
export function airflowLabel(value:string):string {
  return value.replace(/^pos(?:ition)?[_ ]?(\d+)$/i,"Position $1").replaceAll("_"," ").replace(/^./,c=>c.toUpperCase());
}
// Use the right-pointing arrow as the baseline. Vertical is a side view,
// horizontal is a top view (straight ahead points up).
const directions:Record<AirflowAxis,Record<string,number>>={
  vertical:{up:-90,up_mid:-45,middle:0,down_mid:45,down:90},
  horizontal:{left:180,left_mid:225,middle:270,right_mid:315,right:0}
};
export function airflowGlyph(axis:AirflowAxis,position:string):{kind:"off"|"arrow"|"unknown";rotation:number}{
  if(position==="off")return {kind:"off",rotation:0};
  const angle=Object.hasOwn(directions[axis],position)?directions[axis][position]:undefined;
  return angle===undefined?{kind:"unknown",rotation:0}:{kind:"arrow",rotation:angle};
}
export function airflowSummary(mode:string|null|undefined,horizontalMode:string|null|undefined,vertical?:string|null,horizontal?:string|null):string{
  const parts:string[]=[];
  if(mode)parts.push("Swing: "+airflowLabel(mode));
  if(horizontalMode)parts.push("Horizontal swing: "+airflowLabel(horizontalMode));
  if(vertical&&vertical!=="off")parts.push("V: "+airflowLabel(vertical));
  if(horizontal&&horizontal!=="off")parts.push("H: "+airflowLabel(horizontal));
  return parts.join(" · ")||"Swing and fixed direction";
}

export type AutomaticSwing = {enabled:boolean;next:string|null;action:"swing_mode"|"swing_horizontal_mode"};
// For combined HA modes, preserve the other axis on each toggle.
// Independent on/off entities retain their own exact advertised mode strings.
export function automaticSwing(axis:AirflowAxis,modes:string[],current:string|null|undefined,horizontalModes:string[],horizontalCurrent:string|null|undefined):AutomaticSwing|null{
  const independent=horizontalModes.length>0;
  if(independent){
    const options=axis==="horizontal"?horizontalModes:modes;
    const value=axis==="horizontal"?horizontalCurrent:current;
    const on=options.find(m=>m==="on"||m===axis);
    if(!on||!options.includes("off")||options.some(m=>m!=="off"&&m!==on)||!(value==="off"||value===on))return null;
    return {enabled:value===on,next:value===on?"off":on,action:axis==="horizontal"?"swing_horizontal_mode":"swing_mode"};
  }
  if(modes.some(m=>!["off","vertical","horizontal","both"].includes(m))||!current||!modes.includes(current))return null;
  if(!modes.includes(axis)&&!modes.includes("both"))return null;
  const vertical=current==="vertical"||current==="both",horizontal=current==="horizontal"||current==="both";
  const v=axis==="vertical"?!vertical:vertical,h=axis==="horizontal"?!horizontal:horizontal;
  const next=v&&h?"both":v?"vertical":h?"horizontal":"off";
  return {enabled:axis==="vertical"?vertical:horizontal,next:modes.includes(next)?next:null,action:"swing_mode"};
}

const fixedOrder:Record<AirflowAxis,readonly string[]>={
  vertical:["up","up_mid","middle","down_mid","down"],
  horizontal:["left","left_mid","middle","right_mid","right"]
};
// Match the reference layout without inventing options or changing HA values.
export function customDirectionOptions(axis:AirflowAxis,positions:string[]){
  const unique=[...new Set(positions)];
  const known=fixedOrder[axis].filter(p=>unique.includes(p));
  return {known,extra:unique.filter(p=>p!=="off"&&!fixedOrder[axis].includes(p)),canClear:unique.includes("off")};
}
export function louverRayIndex(axis:AirflowAxis,position:string):number{
  return fixedOrder[axis].indexOf(position);
}
