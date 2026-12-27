import assert from "node:assert/strict";
import test from "node:test";
import { getNextSteps, type NextStepInput } from "./next-steps.ts";

const base: NextStepInput = {
  access: { is_minor: false, registrations: ["athlete"], organisations: [], children: 0 },
  draftHref: null, strength: null, hasVerifiedGuardian: false, hasPlatformConsent: false, clarifications: 0, invitations: 0,
};
const keys = (input: Partial<NextStepInput>) => getNextSteps({ ...base, ...input }).map((step) => step.key);

test("a settled member has nothing to do", () => assert.deepEqual(keys({}), []));
test("a new account picks a role, or resumes its draft", () => {
  const access = { ...base.access, registrations: [] };
  assert.deepEqual(keys({ access }), ["chooseRole"]);
  assert.deepEqual(keys({ access, draftHref: "/athlete/register" }), ["finishDraft"]);
});
test("a junior links a guardian before consent is asked for", () => {
  const access = { ...base.access, is_minor: true };
  assert.deepEqual(keys({ access }), ["linkGuardian"]);
  assert.deepEqual(keys({ access, hasVerifiedGuardian: true }), ["giveConsent"]);
  assert.deepEqual(keys({ access, hasVerifiedGuardian: true, hasPlatformConsent: true }), []);
});
test("never shows more than three, most urgent first", () => {
  const strength = { percentage: 0, items: ["a", "b", "c", "d"].map((label) => ({ label, complete: false, href: "/x" })) };
  assert.deepEqual(keys({ strength, clarifications: 1, invitations: 1 }), ["answerReviewer", "invitation", "personal"]);
});
