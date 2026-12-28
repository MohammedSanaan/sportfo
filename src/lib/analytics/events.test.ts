import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { eventForPath, PRODUCT_EVENTS } from "./events.ts";

test("counts detail pages, not lists or deeper pages", () => {
  assert.equal(eventForPath("/opportunities/u17-trials"), "opportunity_viewed");
  assert.equal(eventForPath("/opportunities"), null);
  assert.equal(eventForPath("/events/city-open/register"), null);
  assert.equal(eventForPath("/workspace/messages/1"), null);
  assert.equal(eventForPath("/constructor/x"), null);
  assert.equal(eventForPath("/register/sponsor-csr"), "registration_started");
  assert.equal(eventForPath("/athlete/register"), "registration_started");
  assert.equal(eventForPath("/"), null);
});

test("the database accepts exactly these event names", () => {
  const sql = readFileSync(new URL("../../../supabase/migrations/20261228109000_product_analytics.sql", import.meta.url), "utf8");
  const list = /name text not null check \(name in \(([^)]+)\)\)/.exec(sql)?.[1] ?? "";
  assert.deepEqual([...list.matchAll(/'([a-z_]+)'/g)].map((match) => match[1]).sort(), [...PRODUCT_EVENTS].sort());
});
