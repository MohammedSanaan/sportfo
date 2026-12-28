import { formatDate, todayInIndia } from "@/lib/format-date";
import { indiaDay } from "./thread-model";

type Translate = (key: string) => string;

export function formatTime(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(`${locale}-IN`, { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(iso));
}

/** "Today", "Yesterday" or a date, for a YYYY-MM-DD day in India. */
export function formatDay(day: string, locale: string, t: Translate): string {
  const today = todayInIndia();
  if (day === today) return t("messagesModule.today");
  const yesterday = new Date(new Date(`${today}T00:00:00Z`).getTime() - 86_400_000).toISOString().slice(0, 10);
  return day === yesterday ? t("messagesModule.yesterday") : formatDate(day, locale);
}

/** Compact stamp for list rows: the time today, otherwise the day. */
export function formatStamp(iso: string, locale: string, t: Translate): string {
  const day = indiaDay(iso);
  return day === todayInIndia() ? formatTime(iso, locale) : formatDay(day, locale, t);
}
