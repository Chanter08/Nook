import test from "node:test";
import assert from "node:assert/strict";
import {snapTemperature,arcFraction,temperatureFromArc} from "../src/lib/temperatureDial.ts";
test("temperature respects device bounds and increments",()=>{
 assert.equal(snapTemperature(23.26,16,32,.5),23.5);
 assert.equal(snapTemperature(40,16,32,.5),32);
 assert.equal(snapTemperature(4,16,32,.5),16);
 assert.equal(snapTemperature(30,16,30,3),28);
 assert.equal(snapTemperature(21.3,16,32,.1),21.3);
});
test("arc runs from left minimum to right maximum",()=>{
 assert.equal(arcFraction(38,143,160,143),0);
 assert.equal(arcFraction(160,21,160,143),.5);
 assert.equal(arcFraction(282,143,160,143),1);
 assert.equal(arcFraction(20,170,160,143),0);
 assert.equal(arcFraction(300,170,160,143),1);
 assert.equal(temperatureFromArc(.5,16,32,.5),24);
 assert.equal(temperatureFromArc(.57,16,32,1),25);
});
