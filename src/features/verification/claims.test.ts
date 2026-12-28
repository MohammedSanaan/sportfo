import { test } from "node:test";
import assert from "node:assert/strict";
import { claimLabelKey, effectiveStatus, eventLabelKey, hoursSince, isClaimType } from "./claims.ts";

test("only identity and qualification can be claimed from the generic form", () => {
  assert.equal(isClaimType("identity"), true);
  assert.equal(isClaimType("organisation"), false);
});

test("date of birth corrections are not labelled as identity checks", () => {
  assert.equal(claimLabelKey("identity", "dob:123"), "verificationModule.types.date_of_birth");
  assert.equal(claimLabelKey("identity", "123"), "verificationModule.types.identity");
});

test("a verified claim shows as expired only after its last day", () => {
  assert.equal(effectiveStatus("verified", "2026-12-27", "2026-12-27"), "verified");
  assert.equal(effectiveStatus("verified", "2026-12-26", "2026-12-27"), "expired");
  assert.equal(effectiveStatus("verified", null, "2026-12-27"), "verified");
  assert.equal(effectiveStatus("rejected", "2020-01-01", "2026-12-27"), "rejected");
});

test("a reply reads differently from the first submission", () => {
  assert.equal(eventLabelKey(null, "submitted"), "verificationModule.events.submitted");
  assert.equal(eventLabelKey("clarification", "submitted"), "verificationModule.events.resubmitted");
});

test("hoursSince floors and never goes negative", () => {
  const now = Date.parse("2026-12-27T12:00:00Z");
  assert.equal(hoursSince("2026-12-27T09:30:00Z", now), 2);
  assert.equal(hoursSince("2026-12-28T00:00:00Z", now), 0);
});
