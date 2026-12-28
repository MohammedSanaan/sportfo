import assert from "node:assert/strict";
import test from "node:test";
import { securityHeaders } from "./security-headers.ts";

const read = (options: { supabaseUrl: string | undefined; isDev: boolean }) => new Map(securityHeaders(options).map(({ key, value }) => [key, value]));

test("production policy allows only this app, Supabase and the two video players", () => {
  const headers = read({ supabaseUrl: "https://project.supabase.co", isDev: false });
  const policy = headers.get("Content-Security-Policy") ?? "";
  assert.match(policy, /connect-src 'self' blob: https:\/\/project\.supabase\.co wss:\/\/project\.supabase\.co(;|$)/);
  assert.match(policy, /frame-ancestors 'none'/);
  assert.match(policy, /object-src 'none'/);
  assert.doesNotMatch(policy, /unsafe-eval|\*|http:|ws:/);
  assert.ok(headers.has("Strict-Transport-Security"));
});

test("still valid when Supabase is not configured", () => {
  const policy = read({ supabaseUrl: undefined, isDev: false }).get("Content-Security-Policy") ?? "";
  assert.doesNotMatch(policy, /undefined|false|null/);
});

test("development adds what the dev server needs", () => {
  const headers = read({ supabaseUrl: "http://127.0.0.1:54321", isDev: true });
  assert.match(headers.get("Content-Security-Policy") ?? "", /'unsafe-eval'/);
  assert.equal(headers.has("Strict-Transport-Security"), false);
});
