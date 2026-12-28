import { formatInr } from "@/lib/format-inr";

export type Translate = (key: string, vars?: Record<string, string | number>) => string;

export const EVENT_ROLES = ["owner", "admin", "organiser"] as const;
export const RESULT_SOURCES = ["electronic_timing", "official_scoresheet", "referee_report", "federation_record", "manual_entry"] as const;
export const OUTCOMES = ["finished", "did_not_start", "did_not_finish", "disqualified"] as const;
export const PAGE_SIZE = 20;

export function ageLabel(t: Translate, min: number | null, max: number | null): string {
  if (min && max) return min === max ? t("eventsModule.common.ageExact", { min }) : t("eventsModule.common.ageBand", { min, max });
  if (min) return t("eventsModule.common.ageFrom", { min });
  if (max) return t("eventsModule.common.ageTo", { max });
  return t("eventsModule.common.anyAge");
}

export const feeLabel = (t: Translate, fee: number) => (fee > 0 ? formatInr(fee) : t("eventsModule.common.free"));

export function categoryRules(t: Translate, category: { gender: string; min_age: number | null; max_age: number | null; discipline?: string | null }): string {
  return [category.discipline, t(`eventsModule.common.gender.${category.gender}`), ageLabel(t, category.min_age, category.max_age)].filter(Boolean).join(" · ");
}

export function placeLabel(t: Translate, event: { is_online: boolean; venue_name: string | null; address?: string | null; city: string | null; state: string | null }): string {
  if (event.is_online) return t("eventsModule.common.online");
  return [event.venue_name, event.address, event.city, event.state].filter(Boolean).join(", ");
}

export function resultText(t: Translate, result: { outcome?: string | null; placement?: number | null; mark?: string | null }): string {
  if (result.outcome && result.outcome !== "finished") return t(`eventsModule.common.outcome.${result.outcome}`);
  return [result.placement ? t("eventsModule.results.place_n", { place: result.placement }) : null, result.mark].filter(Boolean).join(", ");
}

/** Positive page number from a query string. */
export const pageNumber = (value: string | string[] | undefined): number => Math.max(1, Math.min(500, Number.parseInt(String(value ?? "1"), 10) || 1));
export const first = (value: string | string[] | undefined): string => (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
export const isUuid = (value: string): boolean => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
