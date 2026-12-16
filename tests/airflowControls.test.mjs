import test from "node:test";
import assert from "node:assert/strict";
import {airflowGlyph,airflowLabel,airflowSummary,automaticSwing,customDirectionOptions,louverRayIndex} from "../src/lib/airflowControls.ts";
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

test("combined swing switches preserve the other direction",()=>{
 const modes=["off","vertical","horizontal","both"];
 assert.deepEqual(automaticSwing("vertical",modes,"horizontal",[],null),{enabled:false,next:"both",action:"swing_mode"});
 assert.deepEqual(automaticSwing("horizontal",modes,"both",[],null),{enabled:true,next:"vertical",action:"swing_mode"});
 assert.equal(automaticSwing("vertical",modes,"vertical",[],null).next,"off");
 assert.equal(automaticSwing("vertical",["off","vertical","horizontal"],"horizontal",[],null).next,null);
});
test("independent swing modes use their own commands",()=>{
 assert.deepEqual(automaticSwing("horizontal",["off","on"],"on",["off","on"],"off"),{enabled:false,next:"on",action:"swing_horizontal_mode"});
 assert.equal(automaticSwing("vertical",["off","vertical"],"vertical",["off","horizontal"],"horizontal").next,"off");
});
test("unknown states and unsupported mode combinations are not guessed",()=>{
 assert.equal(automaticSwing("vertical",["off","vertical","custom"],"custom",[],null),null);
 assert.equal(automaticSwing("horizontal",["off","vertical"],"off",[],null),null);
 assert.equal(automaticSwing("vertical",["off","vertical"],null,[],null),null);
});

test("reference layout has five canonical positions with Off separate",()=>{
 const vertical=["off","down","up_mid","middle","down_mid","up","up"];
 assert.deepEqual(customDirectionOptions("vertical",vertical),{known:["up","up_mid","middle","down_mid","down"],extra:[],canClear:true});
 assert.deepEqual(customDirectionOptions("horizontal",["right","off","middle","left_mid","left","right_mid","custom"]),{known:["left","left_mid","middle","right_mid","right"],extra:["custom"],canClear:true});
});
test("missing positions are not fabricated; all five rays match exact position names",()=>{
 assert.deepEqual(customDirectionOptions("vertical",["middle","up"]),{known:["up","middle"],extra:[],canClear:false});
 assert.deepEqual(["up","up_mid","middle","down_mid","down"].map(p=>louverRayIndex("vertical",p)),[0,1,2,3,4]);
 assert.deepEqual(["left","left_mid","middle","right_mid","right"].map(p=>louverRayIndex("horizontal",p)),[0,1,2,3,4]);
 assert.equal(louverRayIndex("horizontal","off"),-1);
});
