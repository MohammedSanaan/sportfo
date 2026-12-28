// URL and paging helpers for filtered lists.
export const PAGE_SIZE = 20;

type Param = string | string[] | undefined;

export function param(value: Param): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

export function oneOf<T extends string>(value: Param, allowed: readonly T[], fallback: T): T {
  const text = param(value);
  return (allowed as readonly string[]).includes(text) ? (text as T) : fallback;
}

export function pageNumber(value: Param): number {
  const page = Number.parseInt(param(value), 10);
  return Number.isFinite(page) && page > 0 ? Math.min(page, 100_000) : 1;
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/** A real calendar date, or "". 2026-02-31 is rejected, not rolled over. */
export function dateParam(value: Param): string {
  const text = param(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return "";
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text) ? text : "";
}

export function buildHref(path: string, params: Record<string, string | number | undefined | null>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}
