import { redact } from "./redact";

type Fields = Record<string, string | number | boolean | null | undefined>;

// One JSON object per line, so any log collector can filter and alert on
// `event` and `level` without extra parsing.
export function logEvent(level: "info" | "warn" | "error", event: string, fields: Fields = {}): void {
  const safe = Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, typeof value === "string" ? redact(value, 2000) : value]));
  console[level](JSON.stringify({ time: new Date().toISOString(), level, event, ...safe }));
}
