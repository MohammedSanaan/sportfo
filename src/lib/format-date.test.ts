import assert from "node:assert/strict";
import test from "node:test";
import { formatDate, indiaInputToIso, isoToIndiaInput } from "./format-date.ts";

test("bare dates never shift a day", () => {
  assert.equal(formatDate("2026-01-01"), "1 Jan 2026");
});
test("timestamps are shown in India time", () => {
  assert.equal(formatDate("2026-01-01T20:00:00Z"), "2 Jan 2026");
});
test("datetime-local round-trips through India time", () => {
  assert.equal(indiaInputToIso("2026-03-05T09:30"), "2026-03-05T04:00:00.000Z");
  assert.equal(isoToIndiaInput("2026-03-05T04:00:00.000Z"), "2026-03-05T09:30");
  assert.equal(indiaInputToIso("nonsense"), null);
});
