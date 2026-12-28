import assert from "node:assert/strict";
import test from "node:test";
import { buildNumberFor, readAppConfig } from "../app-config.mjs";
import { errorPage } from "../scripts/error-page.mjs";

const read = (env) => readAppConfig({ SPORTFO_APP_URL: "https://app.example.com", ...env }, "1.2.3");

test("reads a production address", () => {
  const app = read({});
  assert.equal(app.origin, "https://app.example.com");
  assert.equal(app.host, "app.example.com");
  assert.equal(app.buildNumber, 10203);
  assert.deepEqual(app.allowedHosts, []);
  assert.equal(app.push, false);
});

test("refuses unsafe addresses", () => {
  for (const url of [undefined, "http://app.example.com", "https://app.example.com/path", "https://user:pw@app.example.com", "javascript:alert(1)"]) {
    assert.throws(() => read({ SPORTFO_APP_URL: url }), String(url));
  }
  assert.equal(read({ SPORTFO_APP_URL: "http://10.0.2.2:3000", SPORTFO_ALLOW_HTTP: "1" }).insecure, true);
});

test("refuses wildcard, scheme or port in extra hosts", () => {
  for (const host of ["*", "*.example.com", "https://a.example.com", "a.example.com:8080", "localhost"]) {
    assert.throws(() => read({ SPORTFO_ALLOWED_HOSTS: host }), host);
  }
  assert.deepEqual(read({ SPORTFO_ALLOWED_HOSTS: " www.example.com, " }).allowedHosts, ["www.example.com"]);
});

test("build numbers always rise with the version", () => {
  assert.ok(buildNumberFor("1.0.10") > buildNumberFor("1.0.9"));
  assert.ok(buildNumberFor("2.0.0") > buildNumberFor("1.99.99"));
  assert.throws(() => buildNumberFor("1.0"));
});

test("the offline page points only at the configured app", () => {
  const html = errorPage("https://app.example.com");
  assert.match(html, /location\.replace\(home\)/);
  assert.match(html, /var home = "https:\/\/app\.example\.com\/workspace"/);
});
