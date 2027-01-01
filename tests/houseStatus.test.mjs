import test from "node:test";
import assert from "node:assert/strict";
import { billStatus, choreStatus, maintenanceStatus } from "../src/lib/houseStatus.ts";

const today = "2026-12-10";
const chore = (dueDate, isCompleted = false) => ({ dueDate, isCompleted });
test("chores: late ones win, completed ones never count", () => {
  assert.deepEqual(choreStatus([chore("2026-12-09"), chore(null)], today), { text: "1 late", late: true });
  assert.deepEqual(choreStatus([chore(today), chore(null)], today), { text: "2 to do", late: false });
  assert.equal(choreStatus([chore("2026-12-01", true)], today), undefined);
});
test("bills: paid ones never count", () => {
  assert.deepEqual(billStatus([{ paidDate: null, dueDate: "2026-12-20" }, { paidDate: today, dueDate: "2026-12-01" }], today), { text: "1 to pay", late: false });
  assert.deepEqual(billStatus([{ paidDate: null, dueDate: "2026-12-09" }], today), { text: "1 late", late: true });
});
test("maintenance: only what is late or due today", () => {
  assert.equal(maintenanceStatus([{ dueDate: "2027-01-01" }, { dueDate: null }], today), undefined);
  assert.deepEqual(maintenanceStatus([{ dueDate: today }], today), { text: "1 due today", late: false });
});
