// Merges the two sources of a member's sporting record into one timeline.
export interface TimelineEntry {
  id: string;
  type: "record" | "achievement";
  kind: string;
  title: string;
  /** Null only for achievements saved without a date. */
  date: string | null;
  endDate: string | null;
  meta: string[];
  details: string | null;
  status: string;
  isShown: boolean;
}

export function sortTimeline(entries: TimelineEntry[]): TimelineEntry[] {
  return [...entries].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || a.title.localeCompare(b.title));
}

/** Consecutive entries grouped by year; undated ones end up last under "". */
export function groupByYear(entries: TimelineEntry[]): Array<{ year: string; entries: TimelineEntry[] }> {
  const groups: Array<{ year: string; entries: TimelineEntry[] }> = [];
  for (const entry of entries) {
    const year = entry.date?.slice(0, 4) ?? "";
    const last = groups.at(-1);
    if (last?.year === year) last.entries.push(entry);
    else groups.push({ year, entries: [entry] });
  }
  return groups;
}
