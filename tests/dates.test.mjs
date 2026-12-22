process.env.TZ = "Europe/Malta";
import test from "node:test";
import assert from "node:assert/strict";
import { formatDay, formatDayTime } from "../src/lib/dates.ts";

const now = new Date("2026-12-22T10:00:00Z");
test("dates are short and show another year", () => {
  assert.equal(formatDay("2026-12-24", now), "24 Dec");
  assert.equal(formatDay("2027-01-11", now), "11 Jan 2027");
  assert.equal(formatDay("not a date", now), "not a date");
});
test("timestamps use local time without seconds", () => assert.equal(formatDayTime("2026-12-24T18:05:00Z", now), "24 Dec, 19:05"));
