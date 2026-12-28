import { getMyPeople } from "@/features/events/queries";
import { formatDate, formatDateTime } from "@/lib/format-date";
import { dayOf } from "./month";

export const ENTRY_TYPES = ["training", "event", "opportunity", "job", "service", "talent", "goal", "personal"] as const;

export const TYPE_DOT: Record<string, string> = {
  training: "bg-emerald-600", event: "bg-brand-600", opportunity: "bg-violet-600", job: "bg-violet-600",
  service: "bg-amber-600", talent: "bg-rose-600", goal: "bg-teal-700", personal: "bg-slate-500",
};

/** Whose calendars this person may open: their own, then their children's. */
export async function getCalendarPeople(userId: string, requested: string) {
  const people = await getMyPeople(userId);
  return { people, person: people.find((item) => item.id === requested) ?? people[0] };
}

const clock = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(`${locale}-IN`, { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(iso));

export function timeLabel(entry: { starts_at: string; all_day: boolean }, day: string, allDay: string, locale: string): string {
  return entry.all_day || dayOf(entry.starts_at) !== day ? allDay : clock(entry.starts_at, locale);
}

export function entryWhen(entry: { starts_at: string; ends_at: string | null; all_day: boolean }, allDay: string, locale: string): string {
  const { starts_at, ends_at } = entry;
  const sameDay = !ends_at || dayOf(starts_at) === dayOf(ends_at);
  if (entry.all_day) return sameDay ? `${formatDate(starts_at, locale)}, ${allDay.toLowerCase()}` : `${formatDate(starts_at, locale)} – ${formatDate(ends_at, locale)}`;
  if (!ends_at || ends_at === starts_at) return formatDateTime(starts_at, locale);
  return `${formatDateTime(starts_at, locale)} – ${sameDay ? clock(ends_at, locale) : formatDateTime(ends_at, locale)}`;
}
