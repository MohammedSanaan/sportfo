import assert from "node:assert/strict";
import test from "node:test";
import { groupByDay, indiaDay, lastSeenMessageId, mergeMessages, settlePending, type ThreadMessage } from "./thread-model.ts";

const message = (id: string, createdAt: string, extra: Partial<ThreadMessage> = {}): ThreadMessage => ({
  id, createdAt, senderId: "me", body: id, isDeleted: false, attachments: [], ...extra,
});

test("mergeMessages keeps order, adds new ones and lets the server replace old copies", () => {
  const merged = mergeMessages(
    [message("a", "2026-12-27T10:00:00.1+00:00"), message("b", "2026-12-27T10:00:00.2+00:00")],
    [message("c", "2026-12-27T10:00:00.15+00:00"), message("b", "2026-12-27T10:00:00.2+00:00", { body: null, isDeleted: true })],
  );
  assert.deepEqual(merged.map((m) => m.id), ["a", "c", "b"]);
  assert.equal(merged[2].isDeleted, true);
});

test("timestamps without fractional seconds sort before later fractions of the same second", () => {
  const merged = mergeMessages([message("later", "2026-12-27T10:00:00.5+00:00")], [message("first", "2026-12-27T10:00:00+00:00")]);
  assert.deepEqual(merged.map((m) => m.id), ["first", "later"]);
});

test("settlePending drops delivered messages and keeps the same array when nothing changed", () => {
  const pending = [{ id: "a", body: "", documents: [], createdAt: "", failed: null }];
  assert.equal(settlePending(pending, []), pending);
  assert.deepEqual(settlePending(pending, [message("a", "2026-12-27T10:00:00+00:00")]), []);
});

test("days follow India time", () => {
  assert.equal(indiaDay("2026-12-27T18:29:00Z"), "2026-12-27");
  assert.equal(indiaDay("2026-12-27T18:31:00Z"), "2026-12-28");
  assert.deepEqual(groupByDay([message("a", "2026-12-27T18:29:00Z"), message("b", "2026-12-27T18:31:00Z")]).map((g) => g.items.length), [1, 1]);
});

test("the read receipt sits on the newest own message that was seen", () => {
  const messages = [message("a", "2026-12-27T10:00:00+00:00"), message("b", "2026-12-27T11:00:00+00:00"), message("c", "2026-12-27T12:00:00+00:00")];
  assert.equal(lastSeenMessageId(messages, "me", "2026-12-27T11:00:00+00:00"), "b");
  assert.equal(lastSeenMessageId(messages, "me", null), null);
  assert.equal(lastSeenMessageId(messages, "someone", "2026-12-27T13:00:00+00:00"), null);
});
