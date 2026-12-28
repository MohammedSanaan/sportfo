import assert from "node:assert/strict";
import { test } from "node:test";
import { jobPostingJsonLd } from "../jobs/json-ld.ts";
import { csvCell, toCsv } from "./csv.ts";
import { canWithdraw, nextDecisions } from "./status.ts";

test("formulas are neutralised and quotes escaped", () => {
  assert.equal(csvCell("=HYPERLINK(1)"), "'=HYPERLINK(1)");
  assert.equal(csvCell("+91"), "'+91");
  assert.equal(csvCell('Say "hi", please'), '"Say ""hi"", please"');
  assert.equal(csvCell(null), "");
  assert.equal(toCsv([["a", 1]]), "\uFEFFa,1\r\n");
});

test("withdrawn applications are final", () => {
  assert.deepEqual(nextDecisions("withdrawn"), []);
  assert.deepEqual(nextDecisions("accepted"), ["rejected"]);
  assert.equal(canWithdraw("rejected"), false);
});

test("job data cannot break out of the script tag", () => {
  const json = jobPostingJsonLd({
    title: "</script><script>alert(1)", description: "a <b>", requirements: null, published_at: "2026-12-01T00:00:00Z", deadline: "2027-01-01", employment_type: "contract",
    mode: "online", venue: null, city: null, state: null, method: "in_app", salary_min: 100, salary_max: null, salary_period: "month",
  }, { name: "Club", website: null });
  assert.ok(!json.includes("<"));
  const data = JSON.parse(json);
  assert.equal(data.description, "<p>a &lt;b&gt;</p>");
  assert.equal(data.jobLocationType, "TELECOMMUTE");
  assert.equal(data.baseSalary.value.unitText, "MONTH");
});
