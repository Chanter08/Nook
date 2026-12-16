import test from "node:test";
import assert from "node:assert/strict";
import {classifyHealth} from "../src/lib/serverHealth.ts";
test("health probe requires actual Nook JSON response",()=>{
  assert.equal(classifyHealth(200,{status:"healthy"}),"online");
  assert.equal(classifyHealth(503,{status:"unhealthy",database:"unavailable"}),"degraded");
  for(const [code,body] of [[200,"<html>"],[200,{}],[502,{status:"healthy"}],[503,null],[401,{}]])assert.equal(classifyHealth(code,body),"unreachable");
});
