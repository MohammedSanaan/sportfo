import assert from "node:assert/strict";
import { test } from "node:test";
import { groupByYear, sortTimeline, type TimelineEntry } from "./timeline.ts";

const entry = (id: string, date: string | null): TimelineEntry =>
  ({ id, date, type: "record", kind: "milestone", title: id, endDate: null, meta: [], details: null, status: "unverified", isShown: false });

test("newest first, undated last, grouped by year", () => {
  const groups = groupByYear(sortTimeline([entry("a", "2024-02-01"), entry("b", null), entry("c", "2025-01-01"), entry("d", "2024-09-01")]));
  assert.deepEqual(groups.map((group) => [group.year, group.entries.map((item) => item.id).join("")]), [["2025", "c"], ["2024", "da"], ["", "b"]]);
});
