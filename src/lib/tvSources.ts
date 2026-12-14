export type TvSourceIcon = "hdmi"|"playstation"|"xbox"|"switch"|"console"|"tv"|"netflix"|"disney"|"jellyfin"|"go-tv"|"youtube"|"prime"|"apple"|"music"|"camera"|"audio"|"media"|"app";
export interface TvSourceOption { source:string; group:"inputs"|"apps"; icon:TvSourceIcon }
export function describeTvSource(source:string):TvSourceOption {
  const name=source.trim().toLowerCase();
  const matches=(pattern:RegExp)=>pattern.test(name);
  let icon:TvSourceIcon="app",group:TvSourceOption["group"]="apps";
  if(matches(/\b(?:ps[345]|play\s*station(?:\s*[345])?)\b/)){icon="playstation";group="inputs";}
  else if(matches(/\bxbox\b/)){icon="xbox";group="inputs";}
  else if(matches(/\b(?:nintendo\s+switch(?:\s+2)?|switch(?:\s+2)?)\b/)){icon="switch";group="inputs";}
  else if(matches(/\b(?:game console|gaming console|console)\b/)){icon="console";group="inputs";}
  else if(matches(/\b(?:hdmi|av input|component input|displayport)\b/)){icon="hdmi";group="inputs";}
  else if(matches(/^(?:live tv|antenna|cable tv|satellite|tv)$/)){icon="tv";group="inputs";}
  else if(matches(/\bnetflix\b/))icon="netflix";
  else if(matches(/\bdisney(?:\+|\s*plus)?\b/))icon="disney";
  else if(matches(/\bjellyfin\b/))icon="jellyfin";
  else if(matches(/\bgo\s*tv\b/))icon="go-tv";
  else if(matches(/\byoutube\b/))icon="youtube";
  else if(matches(/\b(?:prime\s*video|amazon\s*prime)\b/))icon="prime";
  else if(matches(/\bapple\s*tv\b/))icon="apple";
  else if(matches(/\b(?:spotify|music|philharmoniker|radio)\b/))icon="music";
  else if(matches(/\bcamera\b/))icon="camera";
  else if(matches(/\b(?:sound\s*bar|speaker|audio)\b/))icon="audio";
  else if(matches(/\b(?:media player|plex|film|movies)\b/))icon="media";
  return {source,group,icon};
}
export function tvSourceGroups(sources:string[],query=""){
  const needle=query.trim().toLowerCase();
  const unique=[...new Set(sources)].filter(s=>s.trim()&&s.toLowerCase().includes(needle)).map(describeTvSource);
  const sort=(a:TvSourceOption,b:TvSourceOption)=>a.source.localeCompare(b.source,undefined,{numeric:true,sensitivity:"base"});
  return {inputs:unique.filter(s=>s.group==="inputs").sort(sort),apps:unique.filter(s=>s.group==="apps").sort(sort)};
}
