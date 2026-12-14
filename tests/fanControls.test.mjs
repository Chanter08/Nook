import test from "node:test";
import assert from "node:assert/strict";
import { fanControls, nearestFanStop } from "../src/lib/fanControls.ts";
test("Midea manual steps and separate silent/auto",()=>{
 const c=fanControls(["silent","low","medium","high","full","auto"]);
 assert.equal(c.silent,"silent");assert.equal(c.auto,"auto");
 assert.deepEqual(c.stops.map(x=>x.percent),[40,60,80,100]);
 assert.equal(nearestFanStop(c.stops,0).mode,"low");
 assert.equal(nearestFanStop(c.stops,73).mode,"high");
 assert.equal(nearestFanStop(c.stops,100).mode,"full");
});
test("numeric modes preserve exact HA strings and unsupported named modes stay buttons",()=>{
 const c=fanControls(["Auto","Quiet","0","35%","100","boost","999"]);
 assert.deepEqual(c.stops.map(x=>[x.mode,x.percent]),[["0",0],["35%",35],["100",100]]);
 assert.deepEqual(c.other,["boost","999"]);
 assert.equal(c.auto,"Auto");assert.equal(c.silent,"Quiet");
 assert.deepEqual(fanControls(["low","medium","high","auto"]).stops,[]);
});
