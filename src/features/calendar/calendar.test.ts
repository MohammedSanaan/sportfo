import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { foldLine, toIcs } from "./ics.ts";
import { parseEntryForm } from "./entry-form.ts";
import { dayRangeToIso, groupByDay, monthWeeks, parseMonth, shiftMonth } from "./month.ts";

describe("month maths", () => {
  it("starts weeks on Monday and covers the month", () => {
    const weeks = monthWeeks("2027-02");
    assert.equal(weeks[0][0], "2027-02-01");
    assert.equal(weeks.at(-1)?.[6], "2027-02-28");
    assert.equal(monthWeeks("2026-12")[0][0], "2026-11-30");
  });
  it("crosses years and ignores bad input", () => {
    assert.equal(shiftMonth("2026-12", 1), "2027-01");
    assert.equal(parseMonth("2026-13", "2026-12-27"), "2026-12");
  });
  it("uses India midnight", () => {
    assert.deepEqual(dayRangeToIso("2027-01-01", "2027-02-01"), { from: "2026-12-31T18:30:00.000Z", to: "2027-01-31T18:30:00.000Z" });
  });
  it("puts an entry on every day it covers", () => {
    const entries = [{ starts_at: "2027-01-01T20:00:00Z", ends_at: "2027-01-03T18:30:00Z" }, { starts_at: "2027-01-02T04:00:00Z", ends_at: null }];
    assert.deepEqual([...groupByDay(entries, "2027-01-01", "2027-01-31")].map(([day, list]) => [day, list.length]), [["2027-01-02", 2], ["2027-01-03", 1]]);
  });
});

describe("toIcs", () => {
  const entry = { id: "1", title: "Trial; bring kit, shoes", notes: "Line 1\nLine 2", location: null, starts_at: "2027-01-02T04:00:00Z", ends_at: null, all_day: false, updated_at: "2026-12-01T00:00:00Z", url: null };
  it("escapes text and writes UTC times", () => {
    const ics = toIcs([entry]);
    assert.match(ics, /SUMMARY:Trial\\; bring kit\\, shoes\r\n/);
    assert.match(ics, /DESCRIPTION:Line 1\\nLine 2\r\n/);
    assert.match(ics, /DTSTART:20270102T040000Z\r\n/);
  });
  it("writes whole days in India time with an exclusive end", () => {
    assert.match(toIcs([{ ...entry, all_day: true, starts_at: "2027-01-01T18:30:00Z" }]), /DTSTART;VALUE=DATE:20270102\r\nDTEND;VALUE=DATE:20270103/);
  });
  it("folds long lines by bytes without splitting a character", () => {
    const folded = foldLine(`SUMMARY:${"ಕ".repeat(60)}`);
    for (const line of folded.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75);
    assert.equal(folded.replaceAll("\r\n ", ""), `SUMMARY:${"ಕ".repeat(60)}`);
  });
});

describe("parseEntryForm", () => {
  const form = (values: Record<string, string>) => {
    const data = new FormData();
    for (const [key, value] of Object.entries(values)) data.set(key, value);
    return data;
  };
  it("stores whole days at India midnight and never accepts module types", () => {
    const { entry } = parseEntryForm(form({ title: "Camp", all_day: "on", starts: "2027-01-02", ends: "2027-01-03", source_type: "event" }));
    assert.equal(entry?.starts_at, "2027-01-01T18:30:00.000Z");
    assert.equal(entry?.source_type, "personal");
  });
  it("rejects a missing title and an end before the start", () => {
    assert.deepEqual(parseEntryForm(form({ starts: "2027-01-02T10:00", ends: "2027-01-02T09:00" })).errors, { title: "title", ends: "ends" });
  });
});
