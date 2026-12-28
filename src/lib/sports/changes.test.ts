import assert from "node:assert/strict";
import { test } from "node:test";
import { applySportChanges, sportChanges, SPORTS_CATALOG, withSavedSport } from "./catalog.ts";

const stored = () => SPORTS_CATALOG.map((entry) => ({ name: entry.sport, categories: entry.categories, is_active: true }));

test("an unedited list produces no changes", () => {
  assert.deepEqual(sportChanges(stored()), { set: [], off: [] });
  assert.equal(applySportChanges(null).catalog.length, SPORTS_CATALOG.length);
});

test("an added sport is offered under its own new category", () => {
  const sports = applySportChanges(sportChanges([...stored(), { name: "Aaa Ball", categories: ["New Games"], is_active: true }]));
  assert.equal(sports.options[0].value, "Aaa Ball");
  assert.deepEqual(sports.categoriesFor("Aaa Ball"), ["New Games"]);
  assert.deepEqual(sports.groups.find((group) => group.group === "New Games")?.sports.map((entry) => entry.sport), ["Aaa Ball"]);
});

test("a sport switched off is no longer offered but stays valid", () => {
  const sports = applySportChanges(sportChanges(stored().map((row) => (row.name === "Badminton" ? { ...row, is_active: false } : row))));
  assert.equal(sports.options.some((option) => option.value === "Badminton"), false);
  assert.equal(sports.known.includes("Badminton"), true);
  assert.equal(sports.categoriesFor("Badminton").length > 0, true);
  assert.equal(withSavedSport(sports.options, "Badminton")[0].value, "Badminton");
});

test("a renamed sport replaces the built-in name", () => {
  const sports = applySportChanges(sportChanges(stored().map((row) => (row.name === "Badminton" ? { ...row, name: "Badminton (Shuttle)" } : row))));
  const names = sports.options.map((option) => option.value);
  assert.equal(names.includes("Badminton"), false);
  assert.equal(names.includes("Badminton (Shuttle)"), true);
});
