import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import {shoppingDeadline} from "../src/lib/shoppingDeadline.ts";
import {normalizeShoppingList,readShoppingSnapshot,emptyShoppingSnapshot,projectedList,applyCheck,removeCachedItem} from "../src/lib/offlineShopping.ts";

const list={id:1,name:"Shopping",items:[{id:1,name:"Milk"},{id:2,name:"Eggs"}],completedItems:[],itemCount:2,completedCount:0};
test("deadline rejects even if WebView fetch ignores abort",async()=>{
  let signal;
  await assert.rejects(shoppingDeadline(s=>{signal=s;return new Promise(()=>{});},10),{name:"TimeoutError"});
  assert.equal(signal.aborted,true);
});
test("invalid responses never replace a valid list with an empty list",()=>{
  for(const bad of [null,{},[],{...list,items:"bad"},{...list,items:[null]}])assert.throws(()=>normalizeShoppingList(bad));
  assert.equal(normalizeShoppingList(list).itemCount,2);
});
function store({get,write,pending={},cached=null}){
  let view;
  let saved={list:cached,savedAt:null,pending};
  let effects=[];
  const module={exports:{}};
  const source=ts.transpileModule(readFileSync(new URL("../src/hooks/useShoppingList.ts",import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const require=id=>{
    if(id==="react")return {useEffect:f=>effects.push(f),useSyncExternalStore:(_s,g)=>g()};
    if(id==="@/api/client")return {ApiError:class extends Error{}};
    if(id==="@/api/shopping")return {getShoppingList:get,completeShoppingItem:write,restoreShoppingItem:write};
    if(id==="@/lib/shoppingDeadline")return {shoppingDeadline:run=>run(new AbortController().signal)};
    if(id==="@/lib/offlineShopping")return {readShoppingSnapshot:()=>saved,saveShoppingSnapshot:s=>{saved=s;},normalizeShoppingList,projectedList,applyCheck,removeCachedItem,emptyShoppingSnapshot};
    throw Error(id);
  };
  vm.runInNewContext(source,{module,exports:module.exports,require,Date,Math,Promise,Error,console});
  return {view:()=>module.exports.useShoppingList(),saved:()=>saved};
}
test("fresh list is displayed before a stalled offline write",async()=>{
  let finish;
  let writes=0;
  const s=store({get:async()=>list,write:()=>{writes++;return new Promise(resolve=>{finish=resolve;});},pending:{"1":{completed:true,token:"a"}}});
  const refresh=s.view().refresh();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(s.view().loading,false);
  assert.equal(s.view().shoppingList.items[0].name,"Eggs");
  assert.equal(s.view().pendingCount,1);
  assert.equal(writes,1);
  // A second refresh can read even while the write is still pending.
  await s.view().refresh();
  assert.equal(s.view().loading,false);
  finish();
  await refresh;
  assert.equal(s.saved().pending["1"],undefined);
});
test("failed queued write leaves list usable and change preserved",async()=>{
  const s=store({get:async()=>list,write:async()=>{throw Error("offline write");},pending:{"1":{completed:true,token:"a"}}});
  await s.view().refresh();
  assert.equal(s.view().loading,false);
  assert.equal(s.view().error,false);
  assert.equal(s.view().pendingCount,1);
  assert.match(s.view().actionError,/still queued/);
});

test("a damaged cached list does not discard its valid pending changes",()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:()=>JSON.stringify({list:{items:"invalid"},pending:{"1":{completed:true,token:"keep"}},savedAt:null})}});
  try{const saved=readShoppingSnapshot();assert.equal(saved.list,null);assert.equal(saved.pending["1"].token,"keep");}
  finally{if(original)Object.defineProperty(globalThis,"localStorage",original);else delete globalThis.localStorage;}
});
