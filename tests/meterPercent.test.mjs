import test from "node:test";
import assert from "node:assert/strict";
import {meterPercent} from "../src/lib/meterPercent.ts";
test("weekly plan and regular progress",()=>{
 assert.equal(meterPercent(3,0,7),3/7*100);
 assert.equal(meterPercent(0),0);
 assert.equal(meterPercent(100),100);
});
test("manual slider ranges use their actual min and max",()=>{
 assert.equal(meterPercent(40,40,100),0);
 assert.equal(meterPercent(70,40,100),50);
 assert.equal(meterPercent(100,40,100),100);
});
test("clamps bounds and handles invalid ranges",()=>{
 assert.equal(meterPercent(-1),0);
 assert.equal(meterPercent(110),100);
 assert.equal(meterPercent(4,4,4),0);
 assert.equal(meterPercent(NaN),0);
 assert.equal(meterPercent(4,0,Infinity),0);
});
