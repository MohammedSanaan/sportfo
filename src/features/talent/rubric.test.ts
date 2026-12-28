import { test } from "node:test";
import assert from "node:assert/strict";
import { groupTrends, trendPositions, type TrendAssessment } from "./rubric.ts";

const criteria = [{ key: "touch", name: "Touch", description: "", levels: [{ label: "A", description: "" }, { label: "B", description: "" }] }];
const make = (id: string, versionId: string, assessedOn: string, level: number | null, amendsId: string | null = null): TrendAssessment =>
  ({ id, amendsId, versionId, rubricName: "R", version: 1, criteria, ratings: { touch: { level, note: "" } }, assessedOn, context: "", conditions: "" });

test("never compares across rubric versions", () => {
  assert.deepEqual(groupTrends([make("a", "v1", "2026-01-01", 1), make("b", "v2", "2026-02-01", 2)]), []);
});
test("orders by date and ignores superseded and unobserved ratings", () => {
  const [group] = groupTrends([make("c", "v1", "2026-03-01", 2), make("a", "v1", "2026-01-01", 1), make("old", "v1", "2026-02-01", 1), make("fix", "v1", "2026-02-01", 2, "old"), make("n", "v1", "2026-04-01", null)]);
  assert.deepEqual(group.series[0].points.map((p) => p.id), ["a", "fix", "c"]);
});
test("positions follow elapsed time", () => {
  assert.deepEqual(trendPositions(["2026-01-01", "2026-01-02", "2026-01-05"]), [0, 0.25, 1]);
  assert.deepEqual(trendPositions(["2026-01-01", "2026-01-01"]), [0, 1]);
});
