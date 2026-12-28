import assert from "node:assert/strict";
import { test } from "node:test";
import { CANONICAL_SPORTS } from "../../lib/sports/catalog.ts";
import { findSport, searchSports, sportDetails, sportSlug, UNKNOWN_DISCIPLINE_SPORTS } from "./sports.ts";

test("every sport has its own usable slug", () => {
  const slugs = CANONICAL_SPORTS.map(sportSlug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const slug of slugs) assert.match(slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.equal(findSport("football-soccer")?.sport, "Football (Soccer)");
  assert.equal(findSport("quidditch"), undefined);
});

test("disciplines only refer to sports in the catalogue", () => {
  assert.deepEqual(UNKNOWN_DISCIPLINE_SPORTS, []);
});

test("search matches names, disciplines and category", () => {
  assert.ok(searchSports("butterfly", "").some((entry) => entry.sport === "Swimming"));
  assert.ok(searchSports("", "Combat Sports").every((entry) => entry.categories.includes("Combat Sports")));
  assert.deepEqual(searchSports("zzz", ""), []);
});

test("related sports prefer the same family", () => {
  const jump = findSport(sportSlug("Athletics – High Jump"));
  assert.ok(jump);
  assert.ok(sportDetails(jump).related.every((entry) => entry.sport.startsWith("Athletics – ")));
});
