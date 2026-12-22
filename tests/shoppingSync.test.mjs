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
function store({get,write,edit,add,fallback,pending={},cached=null}){
  let view;
  let saved={list:cached,savedAt:null,pending};
  let effects=[];
  const module={exports:{}};
  const source=ts.transpileModule(readFileSync(new URL("../src/hooks/useShoppingList.ts",import.meta.url),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const require=id=>{
    if(id==="react")return {useEffect:f=>effects.push(f),useSyncExternalStore:(_s,g)=>g()};
    if(id==="@/api/client")return {ApiError:class extends Error{}};
    if(id==="@/api/shopping")return {getShoppingList:get,getShoppingListFallback:fallback,updateShoppingItem:edit,addShoppingItem:add,completeShoppingItem:write,restoreShoppingItem:write};
    if(id==="@/lib/shoppingDeadline")return {shoppingDeadline:run=>run(new AbortController().signal)};
    if(id==="@/lib/offlineShopping")return {readShoppingSnapshot:()=>saved,saveShoppingSnapshot:s=>{saved=s;},normalizeShoppingList,projectedList,applyCheck,removeCachedItem,emptyShoppingSnapshot};
    throw Error(id);
  };
  vm.runInNewContext(source,{module,exports:module.exports,require,Date,Math,Promise,Error,TypeError,console});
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

test("shopping read retries a failed fetch with the independent transport",async()=>{
  let fallbacks=0;
  const s=store({get:async()=>{throw new TypeError("fetch failed");},fallback:async()=>{fallbacks++;return list;}});
  await s.view().refresh();
  assert.equal(fallbacks,1);
  assert.equal(s.view().shoppingList.items.length,2);
  assert.equal(s.view().offline,false);
});

test("edit saves the existing item and updates the local snapshot without duplicates",async()=>{
  let server=list;
  const s=store({get:async()=>server,edit:async(id,payload)=>{
    const updated={...server.items.find(i=>i.id===id),...payload};
    server={...server,items:server.items.map(i=>i.id===id?updated:i)};
    return updated;
  }});
  await s.view().refresh();
  await s.view().editItem(1,{name:"Oat milk",quantity:2});
  assert.equal(s.view().shoppingList.items.length,2);
  assert.equal(s.view().shoppingList.items.find(i=>i.id===1).name,"Oat milk");
  assert.equal(s.saved().list.items.find(i=>i.id===1).quantity,2);
});

test("offline item editing is rejected without sending a write",async()=>{
  let edits=0;
  const s=store({get:async()=>{throw new Error("offline");},cached:list,edit:async()=>{edits++;}});
  await assert.rejects(s.view().editItem(1,{name:"Oat milk"}),/Reconnect and sync/);
  assert.equal(edits,0);
  assert.equal(s.view().shoppingList.items[0].name,"Milk");
});

const bigList={id:1,name:"Shopping",items:[1,2,3,4,5,6].map(id=>({id,name:"Item "+id})),completedItems:[],itemCount:6,completedCount:0};
const queued=ids=>Object.fromEntries(ids.map(id=>[String(id),{completed:true,token:"t"+id}]));
test("one refresh sends every queued tick, not only the first few",async()=>{
  const sent=[];
  const s=store({get:async()=>bigList,write:async id=>{sent.push(id);},pending:queued([1,2,3,4,5])});
  await s.view().refresh();
  assert.deepEqual(sent,[1,2,3,4,5]);
  assert.equal(s.view().pendingCount,0);
});
test("an item ticked while another is syncing is sent in the same pass",async()=>{
  const sent=[];
  let release;
  const s=store({get:async()=>bigList,cached:bigList,write:id=>{sent.push(id);return id===1?new Promise(resolve=>{release=resolve;}):Promise.resolve();}});
  const first=s.view();
  void first.completeItem(1);
  await new Promise(resolve=>setImmediate(resolve));
  void first.completeItem(2);
  await new Promise(resolve=>setImmediate(resolve));
  release();
  await new Promise(resolve=>setTimeout(resolve,20));
  assert.deepEqual(sent,[1,2]);
  assert.equal(s.view().pendingCount,0);
});
test("adding an item waits for a sync in progress instead of failing",async()=>{
  let release;
  const added=[];
  const s=store({get:async()=>bigList,cached:bigList,write:()=>new Promise(resolve=>{release=resolve;}),add:async item=>{added.push(item.name);}});
  void s.view().completeItem(1);
  await new Promise(resolve=>setImmediate(resolve));
  const adding=s.view().addItem({name:"Bread"});
  await new Promise(resolve=>setImmediate(resolve));
  release();
  await adding;
  assert.deepEqual(added,["Bread"]);
});
