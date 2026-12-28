// Calendar days are plain YYYY-MM-DD strings in India time throughout, so
// nothing here depends on the server's or the browser's time zone.
const INDIA_OFFSET = 330 * 60_000;

const toDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (day: string, count: number) => toDay(Date.parse(`${day}T00:00:00Z`) + count * 86_400_000);
export const dayOf = (iso: string) => toDay(Date.parse(iso) + INDIA_OFFSET);

export function parseMonth(value: string | undefined, today: string): string {
  return value && /^20\d{2}-(0[1-9]|1[0-2])$/.test(value) ? value : today.slice(0, 7);
}

export function shiftMonth(month: string, by: number): string {
  const [year, index] = month.split("-").map(Number);
  return new Date(Date.UTC(year, index - 1 + by, 1)).toISOString().slice(0, 7);
}

/** Weeks (Monday first) that cover the month, including the days around it. */
export function monthWeeks(month: string): string[][] {
  const first = `${month}-01`;
  const weekday = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const last = addDays(`${shiftMonth(month, 1)}-01`, -1);
  const weeks: string[][] = [];
  for (let start = addDays(first, -weekday); start <= last; start = addDays(start, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, index) => addDays(start, index)));
  }
  return weeks;
}

/** The UTC instants where an India day range starts and ends (end exclusive). */
export function dayRangeToIso(from: string, toExclusive: string): { from: string; to: string } {
  const iso = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - INDIA_OFFSET).toISOString();
  return { from: iso(from), to: iso(toExclusive) };
}

/** Entries keyed by each India day they touch, clipped to [from, to]. */
export function groupByDay<T extends { starts_at: string; ends_at: string | null }>(entries: T[], from: string, to: string): Map<string, T[]> {
  const days = new Map<string, T[]>();
  for (const entry of entries) {
    const first = dayOf(entry.starts_at);
    // Something ending at midnight belongs to the day before.
    const end = entry.ends_at && entry.ends_at > entry.starts_at ? dayOf(new Date(Date.parse(entry.ends_at) - 1).toISOString()) : first;
    for (let day = first < from ? from : first; day <= end && day <= to; day = addDays(day, 1)) {
      const list = days.get(day);
      if (list) list.push(entry);
      else days.set(day, [entry]);
    }
  }
  return new Map([...days].sort(([a], [b]) => a.localeCompare(b)));
}
