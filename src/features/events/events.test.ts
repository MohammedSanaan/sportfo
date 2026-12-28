import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { toCsv } from "./csv.ts";
import { formatWhen, isEventDay, registrationWindow } from "./dates.ts";
import { parseEventForm, parseResultsForm } from "./event-form.ts";
import { eventJsonLd } from "./json-ld.ts";

const form = (values: Record<string, string | string[]>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) for (const item of [value].flat()) data.append(key, item);
  return data;
};

describe("toCsv", () => {
  it("neutralises formulas and quotes separators", () => {
    assert.equal(toCsv([["=HYPERLINK(\"x\")", "a,b", -5, null], [" +91", "@me", "-1", "plain"]]), "\uFEFF\"'=HYPERLINK(\"\"x\"\")\",\"a,b\",-5,\r\n' +91,'@me,'-1,plain\r\n");
  });
});

describe("event dates", () => {
  it("shows one date for a one-day event and two otherwise", () => {
    assert.match(formatWhen("2027-01-03T03:30:00Z", "2027-01-03T09:30:00Z"), /^3 Jan 2027, 9:00\s?am – 3:00\s?pm$/i);
    assert.match(formatWhen("2027-01-03T03:30:00Z", "2027-01-04T09:30:00Z"), /– 4 Jan 2027/);
  });
  it("uses India days for check-in", () => {
    const event = { starts_at: "2027-01-02T20:00:00Z", ends_at: "2027-01-03T10:00:00Z" };
    assert.equal(isEventDay(event, Date.parse("2027-01-02T19:00:00Z")), true);
    assert.equal(isEventDay(event, Date.parse("2027-01-02T18:00:00Z")), false);
  });
  it("knows when registration is open", () => {
    const event = { status: "published", starts_at: "2027-01-10T00:00:00Z", registration_opens_at: "2027-01-01T00:00:00Z", registration_closes_at: "2027-01-05T00:00:00Z" };
    assert.equal(registrationWindow(event, Date.parse("2026-12-31T00:00:00Z")), "upcoming");
    assert.equal(registrationWindow(event, Date.parse("2027-01-02T00:00:00Z")), "open");
    assert.equal(registrationWindow(event, Date.parse("2027-01-06T00:00:00Z")), "closed");
    assert.equal(registrationWindow({ ...event, status: "cancelled" }, Date.parse("2027-01-02T00:00:00Z")), "closed");
  });
});

describe("parseEventForm", () => {
  const valid = {
    title: "State meet", sport: "Swimming", mode: "venue", starts_at: "2027-01-10T09:00", ends_at: "2027-01-10T17:00", registration_closes_at: "2027-01-05T18:00",
    category_key: ["0", "3"], c0_name: "U14", c0_min_age: "10", c0_max_age: "13", c0_fee_inr: "250", c3_name: "Open", c3_gender: "nonsense",
  };
  it("reads details and categories", () => {
    const { details, categories, errors } = parseEventForm(form(valid));
    assert.deepEqual(errors, {});
    assert.equal(details.starts_at, "2027-01-10T03:30:00.000Z");
    assert.deepEqual(categories.map((c) => [c.name, c.fee_inr, c.gender, c.capacity]), [["U14", 250, "open", null], ["Open", 0, "open", null]]);
  });
  it("points at the field that is wrong", () => {
    const { errors } = parseEventForm(form({ ...valid, title: "", ends_at: "2027-01-09T09:00", c0_min_age: "15", c3_name: "", c3_capacity: "2.5" }));
    assert.deepEqual(errors, { title: "title", ends_at: "endBeforeStart", c0_max_age: "ageOrder", c3_capacity: "number", c3_name: "categoryName" });
  });
});

describe("parseResultsForm", () => {
  it("keeps marks as text and rejects a placing of zero", () => {
    const { results, errors } = parseResultsForm(form({ registration: ["a", "b"], placement_a: "1", mark_a: " 10.82 s ", placement_b: "0", outcome_b: "did_not_start" }));
    assert.deepEqual(results[0], { registration_id: "a", outcome: "finished", placement: 1, mark: "10.82 s", note: null });
    assert.deepEqual(errors, { placement_b: "number" });
  });
});

describe("eventJsonLd", () => {
  it("cannot break out of the script tag", () => {
    const json = eventJsonLd({
      title: "</script><script>alert(1)", description: null, sport: "Golf", startsAt: "2027-01-01", endsAt: "2027-01-01", status: "cancelled", isOnline: true,
      venueName: null, address: null, city: null, state: null, url: "https://x.test/events/a", organiser: null, offers: [], validFrom: null,
    });
    assert.ok(!json.includes("<"));
    assert.equal(JSON.parse(json).eventStatus, "https://schema.org/EventCancelled");
  });
});
