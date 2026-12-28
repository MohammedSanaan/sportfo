export interface IcsEntry {
  id: string;
  title: string;
  notes: string | null;
  location: string | null;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  updated_at: string;
  url: string | null;
}

const escapeText = (value: string) => value.replaceAll("\\", "\\\\").replaceAll(";", "\\;").replaceAll(",", "\\,").replace(/\r\n|\r|\n/g, "\\n");
const utcStamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, "");
const indiaDate = (iso: string, addDays = 0) =>
  new Date(Date.parse(iso) + (330 + addDays * 1440) * 60_000).toISOString().slice(0, 10).replaceAll("-", "");

/** RFC 5545 lines are at most 75 bytes; longer ones continue after a space. */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (size + bytes > 74) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += character;
    size += bytes;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

export function toIcs(entries: IcsEntry[]): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SportFo//Calendar//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:SportFo"];
  for (const entry of entries) {
    lines.push("BEGIN:VEVENT", `UID:${entry.id}@sportfo`, `DTSTAMP:${utcStamp(entry.updated_at)}`);
    if (entry.all_day) {
      // DTEND is exclusive for whole days.
      lines.push(`DTSTART;VALUE=DATE:${indiaDate(entry.starts_at)}`, `DTEND;VALUE=DATE:${indiaDate(entry.ends_at ?? entry.starts_at, 1)}`);
    } else {
      lines.push(`DTSTART:${utcStamp(entry.starts_at)}`);
      if (entry.ends_at) lines.push(`DTEND:${utcStamp(entry.ends_at)}`);
    }
    lines.push(`SUMMARY:${escapeText(entry.title)}`);
    if (entry.location) lines.push(`LOCATION:${escapeText(entry.location)}`);
    if (entry.notes) lines.push(`DESCRIPTION:${escapeText(entry.notes)}`);
    if (entry.url) lines.push(`URL:${entry.url}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
