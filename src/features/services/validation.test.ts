import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAvailability, parseListing, parseWholeNumber, validateTerms } from "./validation.ts";

test("whole numbers accept Indian grouping and reject anything else", () => {
  assert.equal(parseWholeNumber("1,50,000"), 150000);
  assert.equal(parseWholeNumber("₹ 900"), 900);
  for (const bad of ["", "-5", "12.5", "1e3", "abc"]) assert.equal(parseWholeNumber(bad), null, bad);
});

test("availability must fit a session and not overlap", () => {
  const rows = (...ranges: object[]) => JSON.stringify(ranges);
  assert.deepEqual(parseAvailability(rows({ weekday: 1, start: "09:00", end: "10:00" }), 60), { ranges: [{ weekday: 1, start: "09:00", end: "10:00" }] });
  assert.deepEqual(parseAvailability(rows({ weekday: 1, start: "09:00", end: "09:30" }), 60), { error: "availabilityShort" });
  assert.deepEqual(parseAvailability(rows({ weekday: 1, start: "09:00", end: "11:00" }, { weekday: 1, start: "10:00", end: "12:00" }), 60), { error: "availabilityOverlap" });
  assert.ok("ranges" in parseAvailability(rows({ weekday: 1, start: "09:00", end: "10:00" }, { weekday: 1, start: "10:00", end: "11:00" }), 60));
  for (const bad of ["nope", "{}", rows({ weekday: 7, start: "09:00", end: "10:00" }), "[null]"]) assert.deepEqual(parseAvailability(bad, 60), { error: "availability" });
});

const fields: Record<string, string> = {
  title: "Recovery sessions", category: "physiotherapy", scope: "Assessment and plan", description: "One to one sessions for athletes.", mode: "in_person",
  state: "Karnataka", city: "Bengaluru", price: "1,500", priceUnit: "session", duration: "60", availability: "[]", cancellationTerms: "Free until the day before", refundTerms: "Full refund",
};
const parse = (extra: Record<string, string> = {}, ages = ["18_plus"]) => parseListing((key) => ({ ...fields, ...extra })[key] ?? "", (key) => (key === "ageGroups" ? ages : []));

test("a complete listing passes; a place is only needed in person", () => {
  assert.deepEqual(parse().errors, {});
  assert.deepEqual(parse({ city: "" }).errors, { city: "city" });
  const online = parse({ mode: "online", city: "", state: "" });
  assert.deepEqual(online.errors, {});
  assert.equal(online.payload.city, null);
  assert.deepEqual(parse({}, []).errors, { ageGroups: "ageGroups" });
});

test("terms need a future time and a venue when in person", () => {
  const get = (extra: Record<string, string> = {}) => (key: string) => ({ duration: "60", fee: "0", mode: "in_person", venue: "Clinic", scope: "Assessment", cancellationTerms: "Free cancel", refundTerms: "Full refund", ...extra })[key] ?? "";
  const now = Date.parse("2026-12-27T00:00:00Z");
  assert.deepEqual(validateTerms(get(), "2026-12-28T00:00:00Z", now), {});
  assert.deepEqual(validateTerms(get(), "2026-12-26T00:00:00Z", now), { startsAt: "future" });
  assert.deepEqual(validateTerms(get({ venue: "" }), "2026-12-28T00:00:00Z", now), { venue: "venue" });
});
