import { parseCsv } from "./csv.ts";

export const MAX_ROSTER_ROWS = 1000;
export const MAX_ROSTER_BYTES = 500 * 1024;
export const GENDERS = ["male", "female", "other"] as const;
export const RELATIONSHIPS = ["mother", "father", "legal_guardian", "other"] as const;

export type RosterField =
  | "full_name" | "date_of_birth" | "gender" | "sport" | "city" | "state" | "phone" | "email" | "roll_number"
  | "guardian_name" | "guardian_phone" | "guardian_relationship";
export type RosterRecord = Record<RosterField, string>;
export type RowProblem =
  | "name_invalid" | "dob_missing" | "dob_invalid" | "gender_invalid" | "phone_invalid" | "email_invalid" | "guardian_missing"
  | "guardian_name_invalid" | "guardian_phone_invalid" | "relationship_invalid" | "too_long" | "column_count" | "duplicate_in_file" | "duplicate_existing";
export type FileProblem = "empty" | "unclosed_quote" | "missing_columns" | "too_many" | "encoding" | "size" | "type";

export interface RosterRow { row: number; record: RosterRecord; problems: RowProblem[] }
export type RosterResult = { ok: true; rows: RosterRow[] } | { ok: false; error: FileProblem; columns?: string[] };

/** Template order; also the accepted headings. */
export const ROSTER_COLUMNS: Array<{ field: RosterField; heading: string; aliases?: string[] }> = [
  { field: "full_name", heading: "Full name", aliases: ["name", "studentname", "membername"] },
  { field: "date_of_birth", heading: "Date of birth", aliases: ["dob", "birthdate"] },
  { field: "gender", heading: "Gender", aliases: ["sex"] },
  { field: "sport", heading: "Sport", aliases: ["primarysport"] },
  { field: "city", heading: "City" },
  { field: "state", heading: "State" },
  { field: "phone", heading: "Phone", aliases: ["mobile", "mobilenumber", "phonenumber"] },
  { field: "email", heading: "Email", aliases: ["emailaddress"] },
  { field: "roll_number", heading: "Roll number", aliases: ["rollno", "admissionnumber", "studentid"] },
  { field: "guardian_name", heading: "Guardian name", aliases: ["parentname"] },
  { field: "guardian_phone", heading: "Guardian phone", aliases: ["parentphone", "guardianmobile", "parentmobile"] },
  { field: "guardian_relationship", heading: "Guardian relationship", aliases: ["relationship"] },
];
const REQUIRED: RosterField[] = ["full_name", "date_of_birth"];
const MAX_LENGTH: Partial<Record<RosterField, number>> = { sport: 80, city: 80, state: 80, email: 200, roll_number: 40 };
const headingKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Accepts 2012-08-20, 20/08/2012, 20-8-2012 and 20.08.2012 (day first). */
export function parseBirthDate(value: string): string | null {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  const dayFirst = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(value);
  const [year, month, day] = iso ? iso.slice(1).map(Number) : dayFirst ? dayFirst.slice(1).reverse().map(Number) : [0, 0, 0];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (!year || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}

/** Digits with a country code; ten digits are taken as an Indian mobile. Null when it can't be a phone number. */
export function normalisePhone(value: string): string | null {
  if (!/^[+\d\s().-]+$/.test(value)) return null;
  const digits = value.replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length === 10) return /^[6-9]/.test(digits) ? `+91${digits}` : null;
  return digits.length >= 11 && digits.length <= 15 ? `+${digits}` : null;
}

function yearsBefore(today: string, years: number): string {
  return `${Number(today.slice(0, 4)) - years}${today.slice(4)}`;
}
export const isUnder18 = (birthDate: string, today: string) => birthDate > yearsBefore(today, 18);

/** Cleans one person's details and lists what is wrong. The database repeats these checks. */
export function checkRecord(input: RosterRecord, today: string): { record: RosterRecord; problems: RowProblem[] } {
  const record = Object.fromEntries(Object.entries(input).map(([key, value]) => [key, value.trim().replace(/\s+/g, " ")])) as RosterRecord;
  const problems: RowProblem[] = [];
  if (record.full_name.length < 2 || record.full_name.length > 120) problems.push("name_invalid");

  const birthDate = parseBirthDate(record.date_of_birth);
  if (!record.date_of_birth) problems.push("dob_missing");
  else if (!birthDate || birthDate > yearsBefore(today, 3) || birthDate < yearsBefore(today, 100)) problems.push("dob_invalid");
  else record.date_of_birth = birthDate;

  const gender = record.gender.toLowerCase();
  record.gender = { m: "male", f: "female", boy: "male", girl: "female" }[gender] ?? gender;
  if (record.gender && !(GENDERS as readonly string[]).includes(record.gender)) problems.push("gender_invalid");

  for (const [field, problem] of [["phone", "phone_invalid"], ["guardian_phone", "guardian_phone_invalid"]] as const) {
    if (!record[field]) continue;
    const phone = normalisePhone(record[field]);
    if (phone) record[field] = phone;
    else problems.push(problem);
  }
  if (record.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(record.email)) problems.push("email_invalid");

  const relationship = record.guardian_relationship.toLowerCase().replace(/[\s-]+/g, "_");
  record.guardian_relationship = { guardian: "legal_guardian", mom: "mother", mum: "mother", dad: "father" }[relationship] ?? relationship;
  if (record.guardian_relationship && !(RELATIONSHIPS as readonly string[]).includes(record.guardian_relationship)) problems.push("relationship_invalid");

  if (record.guardian_name && (record.guardian_name.length < 2 || record.guardian_name.length > 120)) problems.push("guardian_name_invalid");
  if (birthDate && isUnder18(birthDate, today) && (!record.guardian_name || !record.guardian_phone)) problems.push("guardian_missing");
  if (Object.entries(MAX_LENGTH).some(([field, max]) => record[field as RosterField].length > max)) problems.push("too_long");
  return { record, problems };
}

export function parseRoster(text: string, today: string): RosterResult {
  const parsed = parseCsv(text);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const isBlank = (cells: string[]) => cells.every((cell) => cell.trim() === "");
  const headerIndex = parsed.rows.findIndex((cells) => !isBlank(cells));
  if (headerIndex < 0) return { ok: false, error: "empty" };

  const headings = parsed.rows[headerIndex].map(headingKey);
  const columnOf = new Map(ROSTER_COLUMNS.map(({ field, heading, aliases = [] }) => [field, headings.findIndex((name) => name === headingKey(heading) || aliases.includes(name))]));
  const missing = REQUIRED.filter((field) => columnOf.get(field) === -1);
  if (missing.length > 0) return { ok: false, error: "missing_columns", columns: ROSTER_COLUMNS.filter(({ field }) => missing.includes(field)).map(({ heading }) => heading) };

  // Row numbers match what people see in their spreadsheet.
  const body = parsed.rows.map((cells, index) => ({ cells, row: index + 1 })).slice(headerIndex + 1).filter(({ cells }) => !isBlank(cells));
  if (body.length === 0) return { ok: false, error: "empty" };
  if (body.length > MAX_ROSTER_ROWS) return { ok: false, error: "too_many" };

  const seen = new Set<string>();
  const rows = body.map(({ cells, row }): RosterRow => {
    const raw = Object.fromEntries(ROSTER_COLUMNS.map(({ field }) => {
      const index = columnOf.get(field) ?? -1;
      // Undo the apostrophe our own exports put before "+91…".
      return [field, (index < 0 ? "" : (cells[index] ?? "")).replace(/^'(?=\s*[=+\-@])/, "")];
    })) as RosterRecord;
    const { record, problems } = checkRecord(raw, today);
    // Extra filled cells mean an unquoted comma shifted the columns.
    if (cells.slice(headings.length).some((cell) => cell.trim() !== "")) problems.push("column_count");
    const keys = [`${record.full_name.toLowerCase()}|${record.date_of_birth}`, ...(record.roll_number ? [`#${record.roll_number.toLowerCase()}`] : [])];
    if (keys.some((key) => seen.has(key))) problems.push("duplicate_in_file");
    keys.forEach((key) => seen.add(key));
    return { row, record, problems };
  });
  return { ok: true, rows };
}

/** Rejects anything that isn't UTF-8 rather than importing garbled names. */
export function decodeRoster(bytes: ArrayBuffer): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}
