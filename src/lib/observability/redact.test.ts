import assert from "node:assert/strict";
import test from "node:test";
import { pathOnly, redact } from "./redact.ts";

test("removes contact details, tokens and keys", () => {
  assert.equal(redact("Failed for diya.shetty@example.in"), "Failed for [email]");
  assert.equal(redact("phone +91 98765 43210 taken"), "phone [number] taken");
  assert.equal(redact("jwt eyJhbGciOi.eyJzdWIi.c2ln expired"), "jwt [token] expired");
  assert.equal(redact("GET /storage/x.pdf?token=abc123&x=1"), "GET /storage/x.pdf?token=[hidden]&x=1");
  assert.equal(redact("bad key AIzaSyA1234567890abcdef"), "bad key [key]");
});

test("keeps what helps to fix the problem", () => {
  assert.equal(redact('duplicate key value violates constraint "events_slug_key" (23505)'), 'duplicate key value violates constraint "events_slug_key" (23505)');
  assert.equal(redact("x".repeat(600)).length, 501);
});

test("drops the query from paths", () => {
  assert.equal(pathOnly("/auth?next=/workspace&code=123456"), "/auth");
});
