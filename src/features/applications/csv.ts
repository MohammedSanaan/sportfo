// Applicants write these values, and spreadsheets run cells that start with
// = + - or @ as formulas, so those are quoted into plain text.
export function csvCell(value: string | number | null | undefined): string {
  let text = String(value ?? "");
  if (/^\s*[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Includes a byte-order mark so Excel reads Indian-language names correctly. */
export function toCsv(rows: Array<Array<string | number | null | undefined>>): string {
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
