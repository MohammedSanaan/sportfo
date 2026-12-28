// Spreadsheet apps run a cell that starts with one of these as a formula,
// and names and notes here are typed by registrants.
const FORMULA_START = /^\s*[=+\-@\t\r]/;

function cell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);
  const text = String(value);
  const safe = FORMULA_START.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** RFC 4180, with a byte order mark so Excel reads Indian scripts correctly. */
export function toCsv(rows: Array<Array<string | number | boolean | null | undefined>>): string {
  return `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
}
