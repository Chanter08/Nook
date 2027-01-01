import assert from "node:assert/strict";
import { test } from "node:test";
import { createRemoteKeys, longestHold, repeatEvery, slowAfter } from "../src/lib/remoteKeys.ts";

const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
/** A pretend TV that answers after `delay` milliseconds, on a clock the test moves. */
function setup(t, { delay = 50, works = () => true } = {}) {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const sent = [], ends = [];
  let open = 0, most = 0;
  const tv = { delay };
  const keys = createRemoteKeys();
  keys.connect((key, signal) => new Promise(resolve => {
    sent.push(key); most = Math.max(most, ++open);
    const done = ok => { open--; resolve(ok); };
    const timer = setTimeout(() => done(works(sent.length)), tv.delay);
    signal?.addEventListener("abort", () => { clearTimeout(timer); done(false); });
  }), reason => ends.push(reason));
  const pass = async ms => { for (let i = 0; i < ms; i += 10) { t.mock.timers.tick(10); await flush(); } };
  return { keys, sent, ends, tv, pass, most: () => most };
}

test("holding repeats one press at a time and stops on release", async t => {
  const { keys, sent, ends, pass, most } = setup(t);
  keys.hold("VOLUMEUP");
  await pass(1000);
  assert.ok(sent.length >= 5 && sent.length <= 1000 / repeatEvery.VOLUMEUP + 1, String(sent.length));
  const before = sent.length;
  keys.release();
  await pass(5000);
  assert.equal(sent.length, before);
  assert.equal(most(), 1);
  assert.deepEqual(ends, []);
});
test("a release while a repeat is under way sends nothing more", async t => {
  const { keys, sent, pass } = setup(t, { delay: 700 });
  keys.hold("VOLUMEUP");
  await pass(900);
  assert.equal(sent.length, 2);
  keys.release();
  await pass(5000);
  assert.equal(sent.length, 2);
});
test("a slow answer ends the hold", async t => {
  const { keys, sent, ends, tv, pass } = setup(t);
  keys.hold("DOWN");
  await pass(500);
  tv.delay = 60000;
  await pass(200 + slowAfter);
  const before = sent.length;
  assert.deepEqual(ends, ["slow"]);
  await pass(5000);
  assert.equal(sent.length, before);
});
test("a failed press ends the hold", async t => {
  const { keys, sent, ends, pass } = setup(t, { works: n => n < 3 });
  keys.hold("UP");
  await pass(3000);
  assert.equal(sent.length, 3);
  assert.deepEqual(ends, ["failed"]);
});
test("a hold ends by itself when the release is never reported", async t => {
  const { keys, sent, ends, pass } = setup(t);
  keys.hold("VOLUMEDOWN");
  await pass(longestHold + 1000);
  const before = sent.length;
  await pass(3000);
  assert.deepEqual(ends, ["limit"]);
  assert.equal(sent.length, before);
});
test("power, mute and OK never repeat", async t => {
  const { keys, sent, pass } = setup(t);
  for (const key of ["POWER", "MUTE", "ENTER", "HOME", "BACK", "1"]) keys.hold(key);
  await pass(2000);
  assert.deepEqual(sent, []);
});
test("quick taps are sent in order, but only a few wait", async t => {
  const { keys, sent, pass, most } = setup(t, { delay: 300 });
  for (const key of ["UP", "UP", "ENTER", "BACK", "BACK", "BACK"]) { keys.tap(key); await flush(); }
  await pass(5000);
  assert.deepEqual(sent, ["UP", "UP", "ENTER", "BACK"]);
  assert.equal(most(), 1);
});
test("cancel drops taps that were not sent yet", async t => {
  const { keys, sent, pass } = setup(t, { delay: 300 });
  keys.tap("UP"); await flush(); keys.tap("UP"); keys.tap("UP");
  keys.cancel();
  await pass(3000);
  assert.deepEqual(sent, ["UP"]);
});
