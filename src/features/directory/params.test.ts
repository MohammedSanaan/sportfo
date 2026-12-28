import assert from "node:assert/strict";
import { test } from "node:test";
import { hrefWith, likePattern, pageParam, param } from "./params.ts";

test("reads the first value and trims it", () => {
  assert.equal(param({ q: [" a ", "b"] }, "q"), "a");
  assert.equal(param({}, "q"), "");
});

test("a bad page number becomes page 1", () => {
  for (const page of ["0", "-3", "abc", ""]) assert.equal(pageParam({ page }), 1);
  assert.equal(pageParam({ page: "4" }), 4);
});

test("links keep filters and drop empty ones", () => {
  assert.equal(hrefWith("/people", { q: "", sport: "Kho-Kho" }, 2), "/people?sport=Kho-Kho&page=2");
  assert.equal(hrefWith("/people", { q: "" }), "/people");
});

test("wildcards are literal", () => {
  assert.equal(likePattern("50%_\\"), "%50\\%\\_\\\\%");
});
