import { test } from "node:test";
import assert from "node:assert/strict";
import { sumRecords, supportPermissions } from "./application-state.ts";
import { parseProgramme, validateApplication, validateRecord } from "./validation.ts";

const programme: Record<string, string> = {
  title: "Travel fund", description: "Helps young players travel.", terms: "Share receipts within 30 days.", budget: "1,00,000", cap: "20000", deadline: "2027-02-01", minAge: "10", maxAge: "18",
};
const parse = (extra: Record<string, string> = {}) => parseProgramme((key) => ({ ...programme, ...extra })[key] ?? "", (key) => (key === "needCategories" ? ["travel", "bogus"] : []), "2027-01-01");

test("programme limits must make sense together", () => {
  assert.deepEqual(parse().errors, {});
  assert.deepEqual(parse().payload.need_categories, ["travel"]);
  assert.deepEqual(parse({ cap: "200000" }).errors, { cap: "capAboveBudget" });
  assert.deepEqual(parse({ minAge: "20" }).errors, { maxAge: "ageOrder" });
  assert.deepEqual(parse({ deadline: "2026-12-31" }).errors, { deadline: "deadline" });
  assert.equal(parse({ minAge: "", maxAge: "" }).payload.min_age, null);
});

test("an application needs a need, a permitted amount and both agreements", () => {
  const fields = { category: "travel", title: "Bus fare", amount: "5000", acceptTerms: "on", shareConsent: "on" };
  const check = (extra: object = {}) => validateApplication((key) => ({ ...fields, ...extra } as Record<string, string>)[key] ?? "", 10000);
  assert.deepEqual(check(), {});
  assert.deepEqual(check({ amount: "10001" }), { amount: "aboveCap" });
  assert.deepEqual(check({ shareConsent: "" }), { shareConsent: "shareConsent" });
});

test("spending needs a receipt; receipt of money does not", () => {
  const record = (stage: string, documents: string[] = []) => validateRecord((key) => ({ stage, amount: "100", date: "2027-01-01", note: "Train" })[key] ?? "", documents, "2027-01-01");
  assert.deepEqual(record("utilised"), { documents: "receipt" });
  assert.deepEqual(record("utilised", ["a"]), {});
  assert.deepEqual(record("received"), {});
});

test("each stage is limited by the one before it", () => {
  const totals = sumRecords(1000, [{ stage: "received", amount_inr: 600 }, { stage: "allocated", amount_inr: 600 }, { stage: "utilised", amount_inr: 200 }, { stage: "note", amount_inr: null }]);
  assert.deepEqual(supportPermissions("allocated", "applicant", totals).record, [{ stage: "received", left: 400 }, { stage: "utilised", left: 400 }]);
  assert.deepEqual(supportPermissions("allocated", "sponsor", totals).record, []);
  assert.equal(supportPermissions("allocated", "sponsor", totals).release, true);
  assert.equal(supportPermissions("received", "applicant", totals).withdraw, false);
});
