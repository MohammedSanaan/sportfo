import { test } from "node:test";
import assert from "node:assert/strict";
import { availableMoves, availableOutcomes } from "./pipeline.ts";

test("assessed is offered only with a submitted assessment", () => {
  const base = { stage: "reviewed" as const, openInvitation: null };
  assert.deepEqual(availableMoves({ ...base, hasSubmittedAssessment: false }), ["discovered", "shortlisted", "outcome"]);
  assert.ok(availableMoves({ ...base, hasSubmittedAssessment: true }).includes("assessed"));
});
test("an open invitation leaves only an outcome, and a closed entry nothing", () => {
  assert.deepEqual(availableMoves({ stage: "invited", hasSubmittedAssessment: true, openInvitation: "pending" }), ["outcome"]);
  assert.deepEqual(availableMoves({ stage: "outcome", hasSubmittedAssessment: true, openInvitation: null }), []);
});
test("selected needs an accepted invitation", () => {
  assert.ok(!(availableOutcomes("pending") as readonly string[]).includes("selected"));
  assert.ok((availableOutcomes("accepted") as readonly string[]).includes("selected"));
});
