import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function navigation(fetch, cached = { body: "old shell" }) {
  const handlers = {};
  const context = {
    self: { __NOOK_SHELL: { version: "test", assets: ["/index.html"] }, location: { origin: "https://nook.test" },
      addEventListener: (name, handler) => { handlers[name] = handler; } },
    caches: { open: async () => ({ match: async () => cached }) },
    fetch, URL, setTimeout: run => setTimeout(run, 20)
  };
  vm.runInNewContext(readFileSync(new URL("../public/push-sw.js", import.meta.url), "utf8"), context);
  return request => {
    let promise;
    handlers.fetch({request, respondWith: p => { promise = p; }});
    return promise;
  };
}
const request = {method:"GET", mode:"navigate", url:"https://nook.test/smart-home"};
test("online navigation returns latest HTML instead of cached app shell", async () => {
  const fresh = {status:200,body:"new shell"};
  const handle = navigation(async (req, options) => {
    assert.equal(req, request); assert.equal(options.cache,"no-cache"); return fresh;
  });
  assert.equal(await handle(request),fresh);
});
test("offline and server error fall back to coherent cached shell", async () => {
  const cached = {body:"old shell"};
  assert.equal(await navigation(async()=>{throw Error("offline")},cached)(request),cached);
  assert.equal(await navigation(async()=>({status:503}),cached)(request),cached);
});
test("API requests bypass the service worker cache", () => {
  assert.equal(navigation(async()=>{throw Error("should not intercept")})({...request,url:"https://nook.test/api/smart-home/devices"}),undefined);
});
test("a server that never answers opens the saved app instead of hanging", async () => {
  const cached = {body:"old shell"};
  const handle = navigation(() => new Promise(() => {}), cached);
  assert.equal(await handle(request),cached);
});
