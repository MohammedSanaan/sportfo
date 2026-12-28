import { EMPLOYMENT_TYPES, MODES, OPPORTUNITY_TYPES } from "./posting.ts";

export const PAGE_SIZE = 20;
export const AGE_GROUPS: Record<string, [number, number]> = {
  u10: [0, 9], "10-13": [10, 13], "14-17": [14, 17], "18-23": [18, 23], "24-34": [24, 34], "35+": [35, 200],
};
export const CLOSING_DAYS = ["7", "30", "90"];
export const EXPERIENCE_YEARS = ["0", "2", "5", "10"];

export interface PostingFilters {
  q: string; type: string; sport: string; state: string; city: string; mode: string; closing: string; age: string;
  employment: string; experience: string; org: string; sort: "newest" | "deadline"; free: boolean; forMe: boolean; page: number;
}

export type RawParams = Record<string, string | string[] | undefined>;

// Unknown values are dropped rather than rejected, so an old or edited link
// still shows a useful list. "any" is what the selects send for no choice.
export function parseFilters(raw: RawParams): PostingFilters {
  const read = (key: string) => {
    const value = raw[key];
    const text = (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 120) ?? "";
    return text === "any" ? "" : text;
  };
  const oneOf = (key: string, allowed: readonly string[]) => (allowed.includes(read(key)) ? read(key) : "");
  return {
    q: read("q"),
    type: oneOf("type", OPPORTUNITY_TYPES),
    sport: read("sport"),
    state: read("state"),
    city: read("city"),
    mode: oneOf("mode", MODES),
    closing: oneOf("closing", CLOSING_DAYS),
    age: oneOf("age", Object.keys(AGE_GROUPS)),
    employment: oneOf("employment", EMPLOYMENT_TYPES),
    experience: oneOf("experience", EXPERIENCE_YEARS),
    org: /^[a-z0-9-]{2,80}$/.test(read("org")) ? read("org") : "",
    sort: read("sort") === "deadline" ? "deadline" : "newest",
    free: read("free") === "1",
    forMe: read("forMe") === "1",
    page: parsePage(raw.page),
  };
}

export function parsePage(value: string | string[] | undefined): number {
  const page = Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(page) && page > 0 ? Math.min(page, 1000) : 1;
}

/** The filters as a query string, leaving out defaults. */
export function filtersToQuery(filters: PostingFilters, overrides: Partial<PostingFilters> = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, ...overrides })) {
    if (key === "page" ? value === 1 : key === "sort" ? value === "newest" : !value) continue;
    params.set(key, value === true ? "1" : String(value));
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function hasActiveFilters(filters: PostingFilters): boolean {
  return filtersToQuery(filters, { page: 1, sort: "newest" }) !== "";
}

/** Whether any filter inside "More filters" is set, so it can start open. */
export function hasExtraFilters(filters: PostingFilters): boolean {
  return Boolean(filters.city || filters.mode || filters.closing || filters.age || filters.free || filters.forMe || filters.experience || filters.sort !== "newest");
}
