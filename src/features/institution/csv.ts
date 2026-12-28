export type CsvResult = { ok: true; rows: string[][] } | { ok: false; error: "unclosed_quote" };

// RFC 4180 with the variations spreadsheets really produce: a byte order
// mark, CRLF/LF/CR line ends, and ; or tab as the separator.
export function parseCsv(input: string): CsvResult {
  const text = input.replace(/^\uFEFF/, "");
  const separator = detectSeparator(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endRow = () => {
    row.push(cell);
    rows.push(row);
    row = [];
    cell = "";
  };
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') { cell += '"'; i += 1; }
      else quoted = false;
    } else if (char === '"' && cell.trim() === "") { quoted = true; cell = ""; }
    else if (char === separator) { row.push(cell); cell = ""; }
    else if (char === "\n") endRow();
    else if (char === "\r") { endRow(); if (text[i + 1] === "\n") i += 1; }
    else cell += char;
  }
  if (quoted) return { ok: false, error: "unclosed_quote" };
  if (cell !== "" || row.length > 0) endRow();
  return { ok: true, rows };
}

function detectSeparator(text: string): string {
  const header = text.split(/\r|\n/, 1)[0].replace(/"[^"]*"/g, "");
  const count = (separator: string) => header.split(separator).length;
  return [",", ";", "\t"].reduce((best, candidate) => (count(candidate) > count(best) ? candidate : best));
}

// A cell starting with one of these runs as a formula when the file is
// opened in a spreadsheet, so it gets a leading apostrophe.
const FORMULA_START = /^\s*[=+\-@\t\r]/;

function csvCell(value: string | number | null | undefined): string {
  const raw = value == null ? "" : String(value);
  const safe = typeof value === "string" && FORMULA_START.test(raw) ? `'${raw}` : raw;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** With a byte order mark, so Excel reads Indian-language names correctly. */
export function toCsv(rows: Array<Array<string | number | null | undefined>>): string {
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
