process.env.TZ = "Europe/Malta";
import test from "node:test";
import assert from "node:assert/strict";
import { eventCoversDate, getCalendarEventLastDateKey, getEventUntil } from "../src/lib/calendarEvents.ts";

const event = (start, end, allDay = false) => ({ id: "1", title: "Duty", start, end, allDay });
test("all-day events cover every day up to the exclusive end", () => {
  const leave = event("2026-12-22T00:00:00Z", "2026-12-26T00:00:00Z", true);
  assert.equal(getCalendarEventLastDateKey(leave), "2026-12-25");
  assert.deepEqual(["2026-12-21", "2026-12-22", "2026-12-24", "2026-12-25", "2026-12-26"].map(day => eventCoversDate(leave, day)), [false, true, true, true, false]);
  assert.match(getEventUntil(leave) ?? "", /^until Fri,? 25 Dec$/); // The comma depends on the ICU version.
});
test("single days stay single, even without an end", () => {
  for (const end of ["2026-12-23T00:00:00Z", "2026-12-22T00:00:00Z"]) {
    assert.equal(getCalendarEventLastDateKey(event("2026-12-22T00:00:00Z", end, true)), "2026-12-22");
  }
  assert.equal(getEventUntil(event("2026-12-22T08:00:00Z", "2026-12-22T09:00:00Z")), null);
});
test("a shift ending in the morning belongs to the day it started", () => {
  assert.equal(getCalendarEventLastDateKey(event("2026-12-22T19:00:00Z", "2026-12-23T07:00:00Z")), "2026-12-22");
  assert.equal(getCalendarEventLastDateKey(event("2026-12-22T07:00:00Z", "2026-12-23T07:00:00Z")), "2026-12-22");
  assert.equal(getCalendarEventLastDateKey(event("2026-12-22T07:00:00Z", "2026-12-24T07:00:00Z")), "2026-12-23");
  assert.equal(getCalendarEventLastDateKey(event("2026-12-22T07:00:00Z", "2026-12-23T16:00:00Z")), "2026-12-23");
});
