import assert from "node:assert/strict";
import test from "node:test";
import { toSharePath } from "./share-link.ts";

const hosts = ["sportfo.example"];

test("accepts full addresses and paths to public pages", () => {
  assert.equal(toSharePath("https://www.sportfo.example/events/city-open?ref=x#top", hosts), "/events/city-open");
  assert.equal(toSharePath("sportfo.example/jobs/coach-2/", hosts), "/jobs/coach-2");
  assert.equal(toSharePath(" /organisations/lakeside ", hosts), "/organisations/lakeside");
});

test("refuses other sites, private pages and tricks", () => {
  for (const value of ["", "https://evil.example/events/city-open", "//evil.example/events/x", "/workspace/messages/1", "/events", "javascript:alert(1)", "/events/../admin"]) {
    assert.equal(toSharePath(value, hosts), null, value);
  }
});
