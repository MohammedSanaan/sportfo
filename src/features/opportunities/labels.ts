import type { TFunc } from "@/i18n/dictionary";
import { formatDate } from "@/lib/format-date";
import { formatInr } from "@/lib/format-inr";

// Turns listing columns into the short phrases shown in lists and facts.
type Place = { kind: string; mode: string; city: string | null; state: string | null };

export function placeLabel(t: TFunc, posting: Place): string {
  if (posting.mode === "online") return t(posting.kind === "job" ? "jobsModule.list.anywhere" : "opportunitiesModule.list.anywhere");
  return [posting.city, posting.state].filter(Boolean).join(", ");
}

export function modeLabel(t: TFunc, posting: { kind: string; mode: string }): string {
  return t(`${posting.kind === "job" ? "jobsModule" : "opportunitiesModule"}.modes.${posting.mode}`);
}

export function ageLabel(t: TFunc, min: number | null, max: number | null): string {
  if (min !== null && max !== null) return t("opportunitiesModule.detail.ageRange", { min, max });
  if (min !== null) return t("opportunitiesModule.detail.ageMin", { min });
  if (max !== null) return t("opportunitiesModule.detail.ageMax", { max });
  return t("opportunitiesModule.detail.ageAny");
}

export function payLabel(t: TFunc, job: { salary_min: number | null; salary_max: number | null; salary_period: string | null }): string | null {
  const period = t(`jobsModule.periods.${job.salary_period ?? "month"}`);
  const { salary_min: min, salary_max: max } = job;
  if (min !== null && max !== null) {
    return min === max ? `${formatInr(min)} ${period}` : t("jobsModule.detail.payRange", { min: formatInr(min), max: formatInr(max), period });
  }
  if (min !== null) return t("jobsModule.detail.payFrom", { min: formatInr(min), period });
  if (max !== null) return t("jobsModule.detail.payUpTo", { max: formatInr(max), period });
  return null;
}

export function datesLabel(t: TFunc, from: string | null, to: string | null, locale: string): string | null {
  if (!from) return to ? formatDate(to, locale) : null;
  return to && to !== from ? t("opportunitiesModule.detail.dateRange", { from: formatDate(from, locale), to: formatDate(to, locale) }) : formatDate(from, locale);
}

export function disclosedValue(t: TFunc, key: string, value: string | string[]): string | string[] {
  if (Array.isArray(value)) return value;
  if (key === "member_type") return t(`jobsModule.memberTypes.${value}`);
  return key === "gender" || key === "level" ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}
