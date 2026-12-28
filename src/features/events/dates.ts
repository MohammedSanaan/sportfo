import { formatDate, formatDateTime, isoToIndiaInput } from "../../lib/format-date.ts";

const timeOf = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(`${locale}-IN`, { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(iso));

/** The India calendar day of a timestamp, as YYYY-MM-DD. */
export const indiaDay = (iso: string): string => isoToIndiaInput(iso).slice(0, 10);

/** "3 Jan 2027, 9:00 am – 3:00 pm", or both dates when it runs over days. */
export function formatWhen(startsAt: string, endsAt: string | null | undefined, locale = "en"): string {
  const start = formatDateTime(startsAt, locale);
  if (!endsAt || endsAt === startsAt) return start;
  return indiaDay(startsAt) === indiaDay(endsAt) ? `${start} – ${timeOf(endsAt, locale)}` : `${start} – ${formatDateTime(endsAt, locale)}`;
}

export function formatDayRange(startsAt: string, endsAt: string, locale = "en"): string {
  return indiaDay(startsAt) === indiaDay(endsAt) ? formatDate(startsAt, locale) : `${formatDate(startsAt, locale)} – ${formatDate(endsAt, locale)}`;
}

/** Day number and short month for the date block in lists. */
export function dateParts(iso: string, locale = "en"): { day: string; month: string } {
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(`${locale}-IN`, { ...options, timeZone: "Asia/Kolkata" }).format(new Date(iso));
  return { day: part({ day: "numeric" }), month: part({ month: "short" }) };
}

export type RegistrationWindow = "upcoming" | "open" | "closed";

export function registrationWindow(
  event: { status: string; starts_at: string; registration_opens_at: string | null; registration_closes_at: string },
  now: number = Date.now(),
): RegistrationWindow {
  if (event.status !== "published" || Date.parse(event.starts_at) <= now || Date.parse(event.registration_closes_at) <= now) return "closed";
  if (event.registration_opens_at && Date.parse(event.registration_opens_at) > now) return "upcoming";
  return "open";
}

/** Whether today (India) falls on one of the event's days. */
export function isEventDay(event: { starts_at: string; ends_at: string }, now: number = Date.now()): boolean {
  const today = indiaDay(new Date(now).toISOString());
  return today >= indiaDay(event.starts_at) && today <= indiaDay(event.ends_at);
}
