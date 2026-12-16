import test from "node:test";
import assert from "node:assert/strict";
import {describeTvSource,tvSourceGroups} from "../src/lib/tvSources.ts";
test("recognizes the reported LG TV sources and consoles",()=>{
 const sources=["HDMI 4","PS5 Game Console","HDMI 3","Live TV","Netflix","Jellyfin","GO TV","Disney+","Nickelodeon Kart Racers 3: Slime Speedway","Nintendo Switch","Xbox Series X","Camera"];
 const groups=tvSourceGroups(sources);
 assert.deepEqual(groups.inputs.map(x=>x.source),["HDMI 3","HDMI 4","Live TV","Nintendo Switch","PS5 Game Console","Xbox Series X"]);
 assert.equal(groups.apps.find(x=>x.source==="Jellyfin").icon,"jellyfin");
 assert.equal(groups.apps.find(x=>x.source==="Disney+").icon,"disney");
 assert.equal(groups.apps.find(x=>x.source==="GO TV").icon,"go-tv");
 assert.equal(groups.apps.find(x=>x.source.startsWith("Nickelodeon")).icon,"app");
 assert.equal(describeTvSource("PS5 Game Console").icon,"playstation");
});
test("search is case-insensitive and exact source values are preserved",()=>{
 const sources=["Jellyfin","Jellyfin","jellyfin","  HDMI 3  ","HDMI 10","HDMI 2",""];
 assert.deepEqual(tvSourceGroups(sources," JELLY ").apps.map(x=>x.source).sort(),["Jellyfin","jellyfin"]);
 assert.ok(tvSourceGroups(sources).inputs.some(x=>x.source==="  HDMI 3  "));
 assert.deepEqual(tvSourceGroups(sources,"HDMI").inputs.map(x=>x.source.trim()).sort(),["HDMI 10","HDMI 2","HDMI 3"]);
 assert.deepEqual(tvSourceGroups(sources,"nonexistent"),{inputs:[],apps:[]});
});
test("unknown apps remain available and no invented inputs are inserted",()=>{
 assert.deepEqual(tvSourceGroups(["Unknown App"]),{inputs:[],apps:[{source:"Unknown App",group:"apps",icon:"app"}]});
 assert.equal(describeTvSource("LG Sound Bar").icon,"audio");
 assert.equal(describeTvSource("YouTube").icon,"youtube");
});
