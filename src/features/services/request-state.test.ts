import { test } from "node:test";
import assert from "node:assert/strict";
import { requestPermissions, type RequestSide, type RequestSnapshot } from "./request-state.ts";

const now = Date.parse("2027-01-10T10:00:00Z");
const allowed = (side: RequestSide, over: Partial<RequestSnapshot>) =>
  Object.entries(requestPermissions({ status: "new", startsAt: null, completedAt: null, hasOpenTerms: false, clientIsMinor: false, feedback: null, ...over }, side, now))
    .filter(([, on]) => on).map(([name]) => name).sort();

test("before terms exist nobody can accept anything", () => {
  assert.deepEqual(allowed("provider", {}), ["close", "message", "propose"]);
  assert.deepEqual(allowed("client", {}), ["close", "message"]);
});

test("the client decides on terms, or the guardian for a minor", () => {
  const pending = { status: "pending", hasOpenTerms: true };
  assert.ok(allowed("client", pending).includes("decide"));
  assert.ok(!allowed("provider", pending).includes("decide"));
  assert.deepEqual(allowed("client", { ...pending, clientIsMinor: true }), ["close", "message", "waitsForGuardian"]);
  assert.ok(allowed("guardian", { ...pending, clientIsMinor: true }).includes("decide"));
  assert.ok(!allowed("guardian", pending).includes("decide"));
});

test("confirmed sessions can be cancelled before they start and disputed after", () => {
  const future = { status: "confirmed", startsAt: "2027-01-12T10:00:00Z" };
  const past = { status: "confirmed", startsAt: "2027-01-10T09:00:00Z" };
  assert.deepEqual(allowed("client", future), ["close"]);
  assert.deepEqual(allowed("client", { ...future, clientIsMinor: true }), []);
  assert.deepEqual(allowed("provider", future), ["close", "propose"]);
  assert.deepEqual(allowed("client", past), ["dispute"]);
  assert.deepEqual(allowed("provider", past), ["dispute", "start"]);
});

test("feedback once, after completion, by the client side only", () => {
  const done = { status: "completed", completedAt: "2027-01-01T10:00:00Z" };
  assert.deepEqual(allowed("client", done), ["dispute", "feedback"]);
  assert.deepEqual(allowed("client", { ...done, feedback: "in_review" }), ["dispute"]);
  assert.deepEqual(allowed("provider", done), ["dispute"]);
  assert.deepEqual(allowed("client", { ...done, completedAt: "2026-12-01T10:00:00Z", feedback: "published" }), []);
});

test("staff only resolve disputes", () => {
  assert.deepEqual(allowed("staff", { status: "disputed" }), ["resolve"]);
  assert.deepEqual(allowed("staff", { status: "completed", completedAt: "2027-01-09T10:00:00Z" }), []);
});
