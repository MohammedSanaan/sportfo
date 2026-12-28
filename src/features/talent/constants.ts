// Values mirror the CHECK constraints in 20261228108000_talent.sql.
export const PURPOSES = ["trial_selection", "team_recruitment", "scholarship", "development_programme"] as const;
export const AVAILABILITY = ["trials", "team", "academy", "scholarship"] as const;
export const AGE_BANDS = ["under_14", "14_17", "18_21", "22_25", "26_plus"] as const;
export const OPEN_STAGES = ["discovered", "reviewed", "assessed", "shortlisted", "invited"] as const;
export const OUTCOMES = ["selected", "not_selected", "withdrawn"] as const;
export const PAGE_SIZE = 20;

export type Purpose = (typeof PURPOSES)[number];
export type OpenStage = (typeof OPEN_STAGES)[number];
export type Stage = OpenStage | "outcome";

export function oneOf<T extends string>(values: readonly T[], value: unknown): T | null {
  return values.includes(value as T) ? (value as T) : null;
}

export function pageNumber(value: unknown): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 && page < 10_000 ? page : 1;
}
