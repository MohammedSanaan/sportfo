import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { APP_LINK_ROOTS, backAction, classifyLink, downloadFileName, isPushToken, permittedPath } from "./links.ts";

const origin = "https://app.example.com";
const storage = "https://project.supabase.co";

test("permits pages of this app", () => {
  assert.equal(permittedPath("/workspace/messages/1?x=1#end", origin), "/workspace/messages/1?x=1#end");
  assert.equal(permittedPath(`${origin}/events/city-trials`, origin), "/events/city-trials");
  assert.equal(permittedPath("/", origin), "/");
});

test("refuses other origins, schemes and disguised addresses", () => {
  for (const value of [
    "https://evil.example/workspace", "//evil.example/workspace", "/\\evil.example", "http://app.example.com/workspace",
    "https://app.example.com.evil.example/", "https://user@app.example.com/workspace", "https://app.example.com:8443/workspace",
    "javascript:alert(1)", "data:text/html,x", "sportfo://workspace", "/workspace\n", "", null, 5, { url: "/" }, `/workspace?${"a".repeat(3000)}`,
  ]) {
    assert.equal(permittedPath(value, origin), null, String(value));
  }
});

test("refuses internal routes that are not pages", () => {
  for (const value of ["/api/coach", "/_next/static/x.js", "/.well-known/assetlinks.json", "/auth?next=/admin", "/%61pi/coach", "/workspace/../api/coach", "/%E0%A4%A", "/unknown", "///workspace"]) {
    assert.equal(permittedPath(value, origin), null, value);
  }
});

test("sorts links into app pages, downloads and outside links", () => {
  assert.equal(classifyLink("/events/1", origin, storage), "internal");
  assert.equal(classifyLink("/workspace/export.csv", origin, storage, true), "download");
  for (const path of ["vault/1/open?download=1", "applications/1/documents/2", "messages/files/3", "calendar/export?entry=4", "organisations/a/jobs/1/export", "institution/template"]) {
    assert.equal(classifyLink(`/workspace/${path}`, origin, storage), "download", path);
  }
  assert.equal(classifyLink("/workspace/vault/1", origin, storage), "internal");
  assert.equal(classifyLink(`${storage}/storage/v1/object/sign/member-documents/a.pdf?token=t`, origin, storage), "download");
  assert.equal(classifyLink(`${storage}/auth/v1/verify`, origin, storage), "external");
  assert.equal(classifyLink("https://rzp.io/l/x", origin, storage), "external");
  assert.equal(classifyLink(`blob:${origin}/123`, origin, storage, true), "download");
  assert.equal(classifyLink("blob:https://evil.example/123", origin, storage, true), "ignore");
  assert.equal(classifyLink("mailto:a@example.com", origin, storage), "ignore");
  assert.equal(classifyLink("javascript:alert(1)", origin, storage), "ignore");
});

test("makes safe file names", () => {
  assert.equal(downloadFileName("../../etc/passwd", "", "text/plain"), "passwd");
  assert.equal(downloadFileName(null, `${storage}/storage/v1/object/sign/b/u/School%20ID.pdf?token=t`, "application/pdf"), "School ID.pdf");
  assert.equal(downloadFileName("..hidden", "", "application/pdf"), "hidden.pdf");
  assert.equal(downloadFileName(null, `blob:${origin}/9f0c`, "text/csv; charset=utf-8"), "sportfo-file.csv");
  assert.equal(downloadFileName("प्रमाण पत्र.pdf", "", "application/pdf"), "प्रमाण पत्र.pdf");
});

test("checks push tokens", () => {
  assert.equal(isPushToken("a".repeat(64)), true);
  assert.equal(isPushToken(`c${"x".repeat(20)}:APA91b${"Y_-".repeat(40)}`), true);
  for (const value of ["short", `${"a".repeat(64)} `, "<script>".repeat(10), null, 5]) assert.equal(isPushToken(value), false);
});

test("Android back closes, then goes back, then minimises", () => {
  assert.equal(backAction({ hasOpenDialog: true, canGoBack: true, pathname: "/events" }), "close-dialog");
  assert.equal(backAction({ hasOpenDialog: false, canGoBack: true, pathname: "/events" }), "history");
  assert.equal(backAction({ hasOpenDialog: false, canGoBack: false, pathname: "/events" }), "minimise");
  assert.equal(backAction({ hasOpenDialog: false, canGoBack: true, pathname: "/workspace" }), "minimise");
});

test("the Android app claims exactly the same areas", () => {
  const manifest = readFileSync(new URL("../../../mobile/android/app/src/main/AndroidManifest.xml", import.meta.url), "utf8");
  const claimed = [...manifest.matchAll(/android:pathPrefix="\/([a-z-]+)\/?"/g)].map((match) => match[1]).sort();
  assert.deepEqual(claimed, [...APP_LINK_ROOTS].sort());
});
