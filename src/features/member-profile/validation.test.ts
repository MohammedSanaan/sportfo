import assert from "node:assert/strict";
import { test } from "node:test";
import { checkGoal, checkNeed, checkRecord, isRealDate } from "./validation.ts";

test("impossible dates are rejected", () => {
  assert.equal(isRealDate("2025-02-30"), false);
  assert.equal(isRealDate("2024-02-29"), true);
  assert.equal(isRealDate(""), false);
});

test("records need a kind, title and sensible dates", () => {
  assert.deepEqual(Object.keys(checkRecord({}).errors).sort(), ["kind", "startedOn", "title"]);
  assert.equal(checkRecord({ kind: "selection", title: "Squad", startedOn: "2025-05-01", endedOn: "2025-04-01" }).errors.endedOn, "endBeforeStart");
  const ok = checkRecord({ kind: "competition", title: " Final ", startedOn: "2025-05-01", sport: "none", level: "none", visibility: "profile" });
  assert.deepEqual(ok.errors, {});
  assert.deepEqual([ok.values.title, ok.values.sport, ok.values.level, ok.values.visibility], ["Final", null, null, "profile"]);
});

test("an injury is always private", () => {
  assert.equal(checkRecord({ kind: "injury", title: "Knee", startedOn: "2025-05-01", visibility: "profile" }).values.visibility, "private");
});

test("goal progress stays between 0 and 100", () => {
  assert.equal(checkGoal({ title: "Run", progress: "101" }).errors.progress, "progress");
  assert.equal(checkGoal({ title: "Run", progress: "abc" }).errors.progress, "progress");
  assert.deepEqual(checkGoal({ title: "Run", progress: "" }).errors, {});
});

test("amounts accept Indian grouping and must be whole rupees", () => {
  assert.equal(checkNeed({ category: "fees", title: "Fees", amount: "₹1,20,000" }).values.amount_inr, 120000);
  assert.equal(checkNeed({ category: "fees", title: "Fees", amount: "10.5" }).errors.amount, "amount");
  assert.equal(checkNeed({ category: "fees", title: "Fees", amount: "" }).values.amount_inr, null);
});
