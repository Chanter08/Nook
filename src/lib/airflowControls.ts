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
