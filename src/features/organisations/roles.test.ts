import assert from "node:assert/strict";
import { test } from "node:test";
import { assignableRoles, canManageMember, tabPath, tabsForRole } from "./roles.ts";

test("only managers see activity and settings", () => {
  assert.ok(tabsForRole("owner").includes("activity"));
  assert.ok(tabsForRole("admin").includes("settings"));
  for (const role of ["recruiter", "organiser", "coach", "staff"] as const) {
    assert.ok(!tabsForRole(role).includes("activity"));
    assert.ok(!tabsForRole(role).includes("settings"));
  }
  assert.deepEqual(tabsForRole("staff"), ["overview", "members", "teams"]);
});

test("ownership is never assignable and admins cannot create admins", () => {
  assert.ok(!assignableRoles("owner").includes("owner"));
  assert.ok(!assignableRoles("admin").includes("admin"));
  assert.deepEqual(assignableRoles("coach"), []);
});

test("admins cannot manage owners or other admins", () => {
  assert.equal(canManageMember("admin", "owner"), false);
  assert.equal(canManageMember("admin", "admin"), false);
  assert.equal(canManageMember("admin", "coach"), true);
  assert.equal(canManageMember("owner", "admin"), true);
  assert.equal(canManageMember("staff", "staff"), false);
});

test("the overview tab is the organisation's own path", () => {
  assert.equal(tabPath("a", "overview"), "/workspace/organisations/a");
  assert.equal(tabPath("a", "teams"), "/workspace/organisations/a/teams");
});
