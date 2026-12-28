import test from "node:test";
import assert from "node:assert/strict";
import { activeConsents } from "./purposes.ts";

const row = (purpose: string, status: string, link: string) => ({ purpose, status, guardian_link_id: link, notice_version: "v", granted_at: "" });

test("only granted consents from verified links count", () => {
  const active = activeConsents([row("events", "withdrawn", "a"), row("events", "granted", "b"), row("media", "granted", "ended"), row("messaging", "granted", "a")], ["a", "b"]);
  assert.deepEqual([...active.keys()], ["messaging", "events"]);
});
