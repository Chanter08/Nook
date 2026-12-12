import assert from "node:assert/strict";
import { test } from "node:test";
import { defaults,intervals,monthlyUsage,latestRate,electricityCost,waterCost,settingsFrom } from "../src/lib/utilityForecast.ts";
const reading=(id,readingDate,reading)=>({id,readingDate,reading});
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+" != "+expected);
test("residential electricity applies progressive rates and fixed fee",()=>{
  near(electricityCost(6000,365,defaults).total,2000*.1047+4000*.1298+65);
  near(electricityCost(20000,365,defaults).total,2000*.1047+4000*.1298+4000*.1607+10000*.342+65);
});
test("billing periods prorate bands as well as fixed charge",()=>{
  near(electricityCost(1000,365/2,defaults).total,1000*.1047+32.5);
  near(electricityCost(2000,365/2,defaults).total,1000*.1047+1000*.1298+32.5);
  near(electricityCost(0,60,defaults).total,65*60/365);
});
test("registered occupants increase water allowance; domestic tariff is distinct",()=>{
  near(waterCost(70,365,defaults).total,66*1.3965+4*5.1395+59);
  near(waterCost(40,365,{...defaults,residents:0}).total,33*2.185+7*5.1395+59);
  near(electricityCost(1000,365,{...defaults,residents:0}).total,1000*.1365+65);
});
test("monthly interpolation conserves usage and distinguishes missing from zero",()=>{
  const rows=[reading(1,"2026-01-20",100),reading(2,"2026-02-20",131),reading(3,"2026-03-20",131)];
  const values=monthlyUsage(rows,"2026-04-01",4);
  near(values[0].usage,12);near(values[1].usage,19);near(values[2].usage,0);
  assert.equal(values[0].coveredDays,12);assert.equal(values[1].coveredDays,28);assert.equal(values[2].coveredDays,19);
  assert.equal(values[3].usage,null);
});
test("latest date wins duplicate readings; reset is not a forecast",()=>{
  const rows=[reading(1,"2026-01-01",10),reading(2,"2026-01-01",15),reading(3,"2026-01-11",35)];
  near(latestRate(rows).daily,2);
  assert.equal(intervals(rows).length,1);
  rows.push(reading(4,"2026-01-21",5));
  assert.equal(latestRate(rows),null);
  assert.equal(intervals(rows).length,1);
});
test("invalid saved assumptions fall back safely",()=>{
  assert.deepEqual(settingsFrom({residents:-1,electricityFee:-1,waterFee:"bad",days:0}),defaults);
});
