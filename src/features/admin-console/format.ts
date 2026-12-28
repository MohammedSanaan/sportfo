type Translate = (key: string, vars?: Record<string, string | number>) => string;

/** "under an hour", "5 hours", "3 days": a rough age for queues, not an exact duration. */
export function durationText(hours: number, t: Translate): string {
  const whole = Math.round(hours);
  if (whole < 1) return t("adminModule.duration.underHour");
  if (whole < 48) return whole === 1 ? t("adminModule.duration.hour") : t("adminModule.duration.hours", { count: whole });
  return t("adminModule.duration.days", { count: Math.round(whole / 24) });
}

/** Uses a translated label when there is one, otherwise a readable version of the code. */
export function labelOr(t: Translate, key: string, code: string): string {
  const label = t(key);
  if (label !== key) return label;
  const words = code.replace(/[._]/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// A cell starting with one of these is run as a formula by spreadsheet
// apps, and audit reasons are typed by members of the public.
const FORMULA_START = /^[=+\-@\t\r]/;

function csvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  const safe = FORMULA_START.test(raw) ? `'${raw}` : raw;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function toCsv<T extends object>(columns: Array<{ key: keyof T; header: string }>, rows: T[]): string {
  const lines = [columns.map((column) => csvCell(column.header)), ...rows.map((row) => columns.map((column) => csvCell(row[column.key])))];
  return lines.map((line) => line.join(",")).join("\r\n") + "\r\n";
}
