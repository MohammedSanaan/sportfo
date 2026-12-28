import assert from "node:assert/strict";
import { test } from "node:test";
import { filtersToQuery, hasActiveFilters, parseFilters } from "./filters.ts";
import { ageOn, availableActions, blocksApplying, checkEligibility, effectiveStatus, type EligibilityProfile } from "./posting.ts";
import { parsePosting } from "./validate.ts";

const options = { kind: "opportunity" as const, complete: true, today: "2026-12-28", sports: ["Football (Soccer)"], states: ["Karnataka"] };
function form(values: Record<string, string>): FormData {
  const data = new FormData();
  const base = {
    title: "Under 16 trials", type: "trial", sport: "Football (Soccer)", mode: "in_person", city: "Bengaluru", state: "Karnataka", deadline: "2027-01-10",
    description: "Open trials over two days for players across the state.", requirements: "Any player",
  };
  for (const [key, value] of Object.entries({ ...base, ...values })) data.set(key, value);
  return data;
}

test("a listing expires the day after its deadline", () => {
  assert.equal(effectiveStatus({ status: "published", deadline: "2026-12-28" }, "2026-12-28"), "published");
  assert.equal(effectiveStatus({ status: "published", deadline: "2026-12-27" }, "2026-12-28"), "expired");
  assert.equal(effectiveStatus({ status: "paused", deadline: "2026-12-27" }, "2026-12-28"), "paused");
});

test("each status offers only legal actions", () => {
  assert.deepEqual(availableActions("in_review"), ["recall"]);
  assert.deepEqual(availableActions("archived"), []);
});

test("age counts the birthday itself", () => {
  assert.equal(ageOn("2010-12-28", "2026-12-28"), 16);
  assert.equal(ageOn("2010-12-29", "2026-12-28"), 15);
  assert.equal(ageOn(null, "2026-12-28"), null);
});

test("eligibility separates blocking checks from advice", () => {
  const posting = { min_age: 14, max_age: 16, gender: "female", sport: "Football (Soccer)", min_experience: null };
  const profile: EligibilityProfile = { age: 15, gender: "male", sports: ["Football"], isMinor: true, hasApplicationConsent: true };
  const checks = checkEligibility(posting, profile);
  assert.deepEqual(checks.map((check) => check.result), ["met", "unmet", "met", "met"]);
  assert.equal(blocksApplying(checks), false);
  assert.equal(blocksApplying(checkEligibility(posting, { ...profile, hasApplicationConsent: false })), true);
  assert.equal(blocksApplying(checkEligibility(posting, { ...profile, age: 17 })), true);
});

test("filters ignore unknown values and survive a round trip", () => {
  const filters = parseFilters({ q: " coach ", type: "nonsense", sport: "any", mode: "online", page: "-3", org: "../x", free: "1" });
  assert.equal(filters.type, "");
  assert.equal(filters.sport, "");
  assert.equal(filters.page, 1);
  assert.equal(filters.org, "");
  assert.equal(filtersToQuery(filters), "?q=coach&mode=online&free=1");
  assert.equal(filtersToQuery(filters, { page: 2 }), "?q=coach&mode=online&free=1&page=2");
  assert.equal(hasActiveFilters(parseFilters({ sort: "deadline" })), false);
});

test("a complete opportunity passes", () => {
  const { data, errors } = parsePosting(form({ fee_amount: "1,500" }), options);
  assert.deepEqual(errors, {});
  assert.equal(data.fee_amount, 1500);
});

test("submitting needs the essentials, a draft does not", () => {
  const empty = form({ description: "", requirements: "", city: "", deadline: "" });
  assert.deepEqual(Object.keys(parsePosting(empty, options).errors), ["description", "city", "deadline", "requirements"]);
  assert.deepEqual(parsePosting(empty, { ...options, complete: false }).errors, {});
});

test("bad values are caught in drafts too", () => {
  const { errors } = parsePosting(form({
    sport: "Quidditch", min_age: "20", max_age: "10", deadline: "2027-02-30", starts_on: "2027-03-02", ends_on: "2027-03-01", method: "external", external_url: "javascript:alert(1)",
  }), { ...options, complete: false });
  assert.deepEqual(Object.fromEntries(Object.entries(errors).map(([field, error]) => [field, error.key])), {
    sport: "choose", deadline: "date", ends_on: "dates", max_age: "ages", external_url: "url",
  });
});

test("jobs default to adults and never carry a fee", () => {
  const { data, errors } = parsePosting(form({ employment_type: "full_time", fee_amount: "500", min_age: "" }), { ...options, kind: "job" });
  assert.deepEqual(errors, {});
  assert.equal(data.min_age, 18);
  assert.equal(data.fee_amount, 0);
  assert.equal(parsePosting(form({ min_age: "12" }), { ...options, kind: "job" }).errors.min_age?.key, "number");
});
