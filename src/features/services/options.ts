export const SERVICE_CATEGORIES = [
  "coaching", "strength_conditioning", "physiotherapy", "nutrition", "psychology", "sports_medicine",
  "performance_analysis", "career_guidance", "legal_management", "media_production", "other",
] as const;
export const AGE_GROUPS = ["under_13", "13_17", "18_plus"] as const;
export const MODES = ["in_person", "online", "both"] as const;
export const PRICE_UNITS = ["session", "hour", "month", "package"] as const;
export const DURATIONS = [30, 45, 60, 75, 90, 120, 180, 240] as const;
/** Registrations that may list a service; the database applies the same rule. */
export const PROVIDER_TYPES = ["performance_expert", "academy_coach_parent", "management_legal", "media_creator"];
/** Sunday is 0, matching Postgres' day of week; shown Monday first. */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0] as const;

type T = (key: string, vars?: Record<string, string | number>) => string;
export const toOptions = (t: T, prefix: string, values: readonly (string | number)[]) =>
  values.map((value) => ({ value: String(value), label: t(`${prefix}.${value}`) }));

/** Generated RPC types mark every argument as required and non-null. */
export const SQL_NULL = null as unknown as string;

/** Short, readable reference people can quote to each other and to support. */
export const shortReference = (prefix: string, id: string) => `${prefix}-${id.slice(0, 8).toUpperCase()}`;

export const isUuid = (value: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
