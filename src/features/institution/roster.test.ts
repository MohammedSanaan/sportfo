import test from "node:test";
import assert from "node:assert/strict";
import { parseCsv, toCsv } from "./csv.ts";
import { checkRecord, decodeRoster, isUnder18, normalisePhone, parseBirthDate, parseRoster, ROSTER_COLUMNS, type RosterRecord } from "./roster.ts";

const TODAY = "2026-12-28";
const rowsOf = (text: string) => {
  const result = parseCsv(text);
  assert.ok(result.ok);
  return result.rows;
};
const record = (values: Partial<RosterRecord>): RosterRecord => ({ ...(Object.fromEntries(ROSTER_COLUMNS.map(({ field }) => [field, ""])) as RosterRecord), ...values });

test("parseCsv handles quotes, escaped quotes, commas and line breaks in cells", () => {
  assert.deepEqual(rowsOf('a,b\r\n"Rao, Arjun","said ""hi""\nthere"\r\n'), [["a", "b"], ["Rao, Arjun", 'said "hi"\nthere']]);
});

test("parseCsv handles BOM, every line ending, empty cells and no final newline", () => {
  assert.deepEqual(rowsOf("\uFEFFa,b\r1,\n,2"), [["a", "b"], ["1", ""], ["", "2"]]);
});

test("parseCsv detects semicolons and tabs", () => {
  assert.deepEqual(rowsOf("a;b\n1,5;2"), [["a", "b"], ["1,5", "2"]]);
  assert.deepEqual(rowsOf("a\tb\n1\t2"), [["a", "b"], ["1", "2"]]);
});

test("parseCsv reports an unclosed quote instead of swallowing the file", () => {
  assert.deepEqual(parseCsv('a,b\n"oops,1\n2,3'), { ok: false, error: "unclosed_quote" });
});

test("toCsv neutralises formulas and round-trips", () => {
  const csv = toCsv([["=1+1", "+9198", "@x", "-2", "ok, fine", 'q"q', null, -5]]);
  assert.equal(csv, "\uFEFF'=1+1,'+9198,'@x,'-2,\"ok, fine\",\"q\"\"q\",,-5\r\n");
  assert.deepEqual(rowsOf(toCsv([["a", 'b "c"\nd, e']])), [["a", 'b "c"\nd, e']]);
});

test("parseBirthDate reads day-first dates and refuses impossible ones", () => {
  assert.equal(parseBirthDate("20/8/2012"), "2012-08-20");
  assert.equal(parseBirthDate("2012-08-20"), "2012-08-20");
  for (const bad of ["31/02/2012", "08/20/2012", "20/08/12", "", "soon"]) assert.equal(parseBirthDate(bad), null, bad);
});

test("normalisePhone", () => {
  assert.equal(normalisePhone("98450 12345"), "+919845012345");
  assert.equal(normalisePhone("09845012345"), "+919845012345");
  assert.equal(normalisePhone("+974 5555 1234"), "+97455551234");
  for (const bad of ["12345", "9.84501E+09", "1234567890"]) assert.equal(normalisePhone(bad), null, bad);
});

test("isUnder18 changes on the birthday", () => {
  assert.equal(isUnder18("2008-12-28", TODAY), false);
  assert.equal(isUnder18("2008-12-29", TODAY), true);
});

test("under-18s need a guardian contact; adults don't", () => {
  assert.deepEqual(checkRecord(record({ full_name: "Asha", date_of_birth: "2014-01-01" }), TODAY).problems, ["guardian_missing"]);
  assert.deepEqual(checkRecord(record({ full_name: "Asha", date_of_birth: "2000-01-01" }), TODAY).problems, []);
});

test("checkRecord normalises common spellings", () => {
  const { record: clean, problems } = checkRecord(record({ full_name: "  Asha   Rao ", date_of_birth: "1/1/2014", gender: "F", guardian_name: "Ila", guardian_phone: "9845012345", guardian_relationship: "Legal Guardian" }), TODAY);
  assert.deepEqual(problems, []);
  assert.deepEqual([clean.full_name, clean.date_of_birth, clean.gender, clean.guardian_relationship], ["Asha Rao", "2014-01-01", "female", "legal_guardian"]);
});

test("parseRoster accepts headings in any order, skips blank rows and keeps spreadsheet row numbers", () => {
  const result = parseRoster("DOB,Student Name\n\n2000-01-01,Asha\n,\nbad,B\n", TODAY);
  assert.ok(result.ok);
  assert.deepEqual(result.rows.map(({ row, problems }) => [row, problems]), [[3, []], [5, ["name_invalid", "dob_invalid"]]]);
});

test("parseRoster finds duplicates in the file by person or roll number", () => {
  const result = parseRoster("name,dob,roll no\nAsha,2000-01-01,1\nasha ,01/01/2000,2\nOther,2000-01-02,1", TODAY);
  assert.ok(result.ok);
  assert.deepEqual(result.rows.map((row) => row.problems), [[], ["duplicate_in_file"], ["duplicate_in_file"]]);
});

test("parseRoster flags rows shifted by a stray comma", () => {
  const result = parseRoster("name,dob\nAsha,2000-01-01,extra", TODAY);
  assert.ok(result.ok);
  assert.deepEqual(result.rows[0].problems, ["column_count"]);
});

test("parseRoster file problems", () => {
  assert.deepEqual(parseRoster("", TODAY), { ok: false, error: "empty" });
  assert.deepEqual(parseRoster("name,dob", TODAY), { ok: false, error: "empty" });
  assert.deepEqual(parseRoster("name\nx", TODAY), { ok: false, error: "missing_columns", columns: ["Date of birth"] });
  assert.deepEqual(parseRoster(`name,dob\n${"a,2000-01-01\n".repeat(1001)}`, TODAY), { ok: false, error: "too_many" });
});

test("an exported phone number imports again", () => {
  const result = parseRoster(toCsv([["Full name", "Date of birth", "Phone"], ["Asha", "2000-01-01", "+919845012345"]]), TODAY);
  assert.ok(result.ok);
  assert.equal(result.rows[0].record.phone, "+919845012345");
});

test("decodeRoster refuses other encodings", () => {
  assert.equal(decodeRoster(new Uint8Array([0x41, 0xe9, 0x42]).buffer), null);
  assert.equal(decodeRoster(new TextEncoder().encode("ಆಶಾ").buffer), "ಆಶಾ");
});
