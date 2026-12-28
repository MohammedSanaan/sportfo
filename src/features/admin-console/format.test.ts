import { test } from "node:test";
import assert from "node:assert/strict";
import { durationText, labelOr, toCsv } from "./format.ts";
import { buildHref, dateParam, isUuid, oneOf, pageNumber } from "./query.ts";

const t = (key: string, vars?: Record<string, string | number>) => (vars ? `${key}:${vars.count}` : key);

test("durations read in hours, then days", () => {
  assert.equal(durationText(0.2, t), "adminModule.duration.underHour");
  assert.equal(durationText(1.1, t), "adminModule.duration.hour");
  assert.equal(durationText(47, t), "adminModule.duration.hours:47");
  assert.equal(durationText(72, t), "adminModule.duration.days:3");
});

test("unknown codes become readable words", () => {
  assert.equal(labelOr(t, "x.y", "role.granted"), "Role granted");
});

test("csv quotes, escapes and neutralises formulas", () => {
  const rows = [{ a: 'say "hi", now', b: "=HYPERLINK(1)" }, { a: null, b: { x: 1 } }, { a: "line\nbreak", b: "-5" }];
  assert.equal(
    toCsv([{ key: "a", header: "A" }, { key: "b", header: "B" }], rows as Array<{ a: unknown; b: unknown }>),
    'A,B\r\n"say ""hi"", now",\'=HYPERLINK(1)\r\n,"{""x"":1}"\r\n"line\nbreak",\'-5\r\n',
  );
});

test("query helpers reject bad input", () => {
  assert.equal(pageNumber("-3"), 1);
  assert.equal(pageNumber("abc"), 1);
  assert.equal(pageNumber(["4", "5"]), 4);
  assert.equal(dateParam("2026-02-31"), "");
  assert.equal(dateParam("2026-02-28"), "2026-02-28");
  assert.equal(oneOf("nope", ["a", "b"], "a"), "a");
  assert.equal(isUuid("1; drop"), false);
  assert.equal(buildHref("/x", { a: "1", b: "", c: undefined, d: 2 }), "/x?a=1&d=2");
});
