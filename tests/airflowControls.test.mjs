import test from "node:test";
import assert from "node:assert/strict";
import {airflowGlyph,airflowLabel,airflowSummary} from "../src/lib/airflowControls.ts";
test("Midea vertical angle icons are distinct and in physical side-view order",()=>{
  assert.deepEqual(["up","up_mid","middle","down_mid","down"].map(p=>airflowGlyph("vertical",p).rotation),[-90,-45,0,45,90]);
});
test("Midea horizontal angles show a top view with straight ahead pointing up",()=>{
  assert.deepEqual(["left","left_mid","middle","right_mid","right"].map(p=>airflowGlyph("horizontal",p).rotation),[180,225,270,315,0]);
});
test("off and unknown positions never pretend to be known directions",()=>{
  assert.equal(airflowGlyph("vertical","off").kind,"off");
  assert.equal(airflowGlyph("horizontal","position_4").kind,"unknown");
  assert.equal(airflowGlyph("horizontal","constructor").kind,"unknown");
  assert.equal(airflowLabel("position_4"),"Position 4");
  assert.equal(airflowLabel("up_mid"),"Up mid");
});
test("compact summary reflects swing and available fixed angles",()=>{
  assert.equal(airflowSummary("off",null,"up_mid","left"),"Swing: Off · V: Up mid · H: Left");
  assert.equal(airflowSummary(null,null,null,null),"Swing and fixed direction");
});
