import assert from "node:assert/strict";
import { test } from "node:test";
import { checkVaultFile, describeDevice, formatBytes, shareState, titleFromFilename } from "./vault-file.ts";

test("files are checked for type, size and content", () => {
  assert.equal(checkVaultFile({ type: "application/pdf", size: 10 }), null);
  assert.equal(checkVaultFile({ type: "application/zip", size: 10 }), "type");
  assert.equal(checkVaultFile({ type: "image/png", size: 0 }), "empty");
  assert.equal(checkVaultFile({ type: "image/png", size: 10 * 1024 * 1024 + 1 }), "size");
});

test("titles come from the file name", () => {
  assert.equal(titleFromFilename("state_final  2025.pdf"), "state final 2025");
  assert.equal(titleFromFilename(".pdf"), "Document");
  assert.equal(titleFromFilename("a".repeat(300) + ".pdf").length, 160);
});

test("sizes read naturally", () => {
  assert.equal(formatBytes(10), "1 KB");
  assert.equal(formatBytes(1.5 * 1024 * 1024), "1.5 MB");
  assert.equal(formatBytes(200 * 1024 * 1024), "200 MB");
});

test("a revoked share wins over an expired one", () => {
  const now = Date.parse("2026-01-10T00:00:00Z");
  assert.equal(shareState({ revoked_at: null, expires_at: null }, now), "active");
  assert.equal(shareState({ revoked_at: null, expires_at: "2026-01-09T00:00:00Z" }, now), "expired");
  assert.equal(shareState({ revoked_at: "2026-01-01T00:00:00Z", expires_at: "2026-01-09T00:00:00Z" }, now), "revoked");
});

test("devices are described plainly", () => {
  assert.deepEqual(describeDevice("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36"), { browser: "Chrome", system: "Android" });
  assert.deepEqual(describeDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Version/17.0 Safari/604.1"), { browser: "Safari", system: "iPhone" });
  assert.equal(describeDevice("node"), null);
});
