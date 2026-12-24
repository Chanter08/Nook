import test from "node:test";
import assert from "node:assert/strict";
import { climateStatus, describeSmartHome, homeClimate, nudgeTemperature, temperatureReason, turnOnMode } from "../src/lib/climate.ts";

const ac = (id, extra = {}) => ({ entityId: id, name: id, state: "heat", approved: true, available: true, currentTemperature: 19.5, targetTemperature: 21, minTemperature: 16, maxTemperature: 30,
  temperatureStep: 0.5, temperatureUnit: "°C", hvacModes: ["off", "heat", "cool"], fanModes: [], fanMode: null, hvacAction: "heating", supportsTemperature: true, ...extra });

test("status says what the AC is doing and the room temperature", () => {
  assert.equal(climateStatus(ac("a")), "Heating · 19.5°C inside");
  assert.equal(climateStatus(ac("a", { hvacAction: "idle" })), "Heat, idle · 19.5°C inside");
  assert.equal(climateStatus(ac("a", { hvacAction: null, currentTemperature: null })), "Heat");
  assert.equal(climateStatus(ac("a", { state: "off", hvacAction: "off" })), "Off · 19.5°C inside");
  assert.equal(climateStatus(ac("a", { available: false, state: "unavailable" })), "Not responding");
});
test("temperature steps stay within what the AC allows", () => {
  assert.equal(nudgeTemperature(ac("a"), 21, 1), 21.5);
  assert.equal(nudgeTemperature(ac("a"), 30, 1), 30);
  assert.equal(nudgeTemperature(ac("a"), 16, -1), 16);
  assert.equal(nudgeTemperature(ac("a", { temperatureStep: null }), 21, -1), 20);
  assert.equal(temperatureReason(ac("a")), null);
  for (const extra of [{ state: "off" }, { state: "fan_only" }, { state: "heat_cool" }, { targetTemperature: null }, { maxTemperature: null }, { supportsTemperature: false }, { available: false }]) assert.ok(temperatureReason(ac("a", extra)));
});
test("turning on resumes the last mode and never guesses", () => {
  assert.equal(turnOnMode(ac("a"), "cool"), "cool");
  for (const mode of [undefined, "off", "dry"]) assert.equal(turnOnMode(ac("a"), mode), null);
});
test("Home shows the AC in use", () => {
  const off = { state: "off" }, gone = { available: false };
  const pick = (devices, last = null) => homeClimate(devices, last)?.entityId ?? null;
  assert.equal(pick([ac("a", off), ac("b")], "a"), "b");
  assert.equal(pick([ac("a"), ac("b")], "b"), "b");
  assert.equal(pick([ac("a", off), ac("b", off)], "b"), "b");
  assert.equal(pick([ac("a", gone), ac("b", off)], "a"), "b");
  assert.equal(pick([ac("a", { approved: false })]), null);
  assert.equal(pick([]), null);
});
test("the summary counts what is on", () => {
  const tv = state => ({ available: true, state }), box = powerState => ({ powerAvailable: true, powerState });
  assert.equal(describeSmartHome({ configured: true, devices: [ac("a"), ac("b", { available: false })], televisions: [tv("on"), tv("standby")], syncBoxes: [box("on")] }), "3 devices on · 1 not responding");
  assert.equal(describeSmartHome({ configured: true, devices: [ac("a", { state: "off" })] }), "Everything is off");
});
