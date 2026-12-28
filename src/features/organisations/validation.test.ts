import assert from "node:assert/strict";
import { test } from "node:test";
import { normaliseWebsite, validateProfile, validateRepresentative, validateTeam } from "./validation.ts";
import { canSubmitVerification, effectiveVerification } from "./verification.ts";

const from = (values: Record<string, string>) => (key: string) => values[key] ?? "";

test("websites are completed or refused", () => {
  assert.equal(normaliseWebsite(""), "");
  assert.equal(normaliseWebsite(" example.org "), "https://example.org");
  assert.equal(normaliseWebsite("http://example.org/a"), "http://example.org/a");
  assert.equal(normaliseWebsite("javascript:alert(1)"), null);
  assert.equal(normaliseWebsite("nonsense"), null);
});

test("profile needs a type and a name", () => {
  assert.deepEqual(Object.keys(validateProfile(from({}))), ["kind", "name"]);
  assert.deepEqual(validateProfile(from({ kind: "club", name: "Sunrise" })), {});
});

test("representative needs a name and email; phone is checked only when given", () => {
  assert.deepEqual(Object.keys(validateRepresentative(from({}))), ["representativeName", "contactEmail"]);
  const ok = { representativeName: "Neha", contactEmail: "n@club.in" };
  assert.deepEqual(validateRepresentative(from(ok)), {});
  assert.deepEqual(validateRepresentative(from({ ...ok, contactPhone: "12" })), { contactPhone: "phone" });
});

test("teams need a name and a sport", () => {
  assert.deepEqual(Object.keys(validateTeam(from({}))), ["name", "sport"]);
});

test("a badge past its end date reads as expired", () => {
  assert.equal(effectiveVerification({ verification_status: "verified", verified_until: "2026-01-01" }, "2026-01-02"), "expired");
  assert.equal(effectiveVerification({ verification_status: "verified", verified_until: "2026-01-02" }, "2026-01-02"), "verified");
  assert.equal(effectiveVerification({ verification_status: "verified", verified_until: null }, "2026-01-02"), "verified");
});

test("renewal opens 60 days before a badge ends", () => {
  const verified = (until: string | null) => ({ verification_status: "verified", verified_until: until });
  assert.equal(canSubmitVerification(verified(null), "2026-01-01"), false);
  assert.equal(canSubmitVerification(verified("2026-03-02"), "2026-01-01"), true);
  assert.equal(canSubmitVerification(verified("2026-03-03"), "2026-01-01"), false);
  assert.equal(canSubmitVerification({ verification_status: "rejected", verified_until: null }, "2026-01-01"), true);
});
