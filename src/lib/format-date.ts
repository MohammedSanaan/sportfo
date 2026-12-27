// Dates are always shown in India time: the server runs in UTC, and
// letting it format in its own zone would show the wrong day after 18:30.
const TIME_ZONE = "Asia/Kolkata";

export function formatDate(value: string | null | undefined, locale = "en"): string {
  if (!value) return "";
  // A bare date has no time zone; anchor it so it can't shift a day.
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00+05:30` : value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(`${locale}-IN`, { day: "numeric", month: "short", year: "numeric", timeZone: TIME_ZONE }).format(date);
}

export function formatDateTime(value: string | null | undefined, locale = "en"): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(`${locale}-IN`, {
    day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: TIME_ZONE,
  }).format(date);
}

/** Converts a datetime-local input value (India time) to an ISO timestamp, or null. */
export function indiaInputToIso(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+05:30`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** The reverse, for a datetime-local input's defaultValue. */
export function isoToIndiaInput(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() + 330 * 60_000).toISOString().slice(0, 16);
}

export function todayInIndia(): string {
  return new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
}
