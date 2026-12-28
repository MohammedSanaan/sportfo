// Checks for the journey, goal and need forms. Returns error codes, which
// are looked up as t("profileModule.errors.<code>").
export const RECORD_KINDS = ["milestone", "membership", "selection", "competition", "injury"] as const;
export const RECORD_LEVELS = ["school", "club", "taluk", "district", "division", "state", "national", "international"] as const;
export const GOAL_CATEGORIES = ["performance", "competition", "fitness", "skill", "education", "career", "other"] as const;
export const GOAL_STATUSES = ["active", "paused", "completed", "closed"] as const;
export const NEED_CATEGORIES = ["fees", "travel", "equipment", "coaching", "nutrition", "medical", "education", "facilities", "other"] as const;
export const NEED_STATUSES = ["open", "met", "closed"] as const;
export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export const TIMES = ["early_morning", "morning", "afternoon", "evening", "flexible"] as const;
export const FORMATS = ["in_person", "online", "either"] as const;

export type Errors = Record<string, string>;
export type Checked<T> = { values: T; errors: Errors };
type Raw = Record<string, string>;

export function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const orNull = (value: string | undefined) => value?.trim() || null;
/** Selects use "none" for "not set", since an empty option can't be re-chosen. */
export const choice = <T extends string>(value: string | undefined, allowed: readonly T[]): T | null =>
  allowed.includes(value as T) ? (value as T) : null;

function checkTitle(title: string, errors: Errors) {
  if (title.length < 2 || title.length > 160) errors.title = "title";
}

export function checkRecord(raw: Raw) {
  const errors: Errors = {};
  const kind = choice(raw.kind, RECORD_KINDS);
  const title = (raw.title ?? "").trim();
  const startedOn = raw.startedOn ?? "";
  const endedOn = orNull(raw.endedOn);
  if (!kind) errors.kind = "choose";
  checkTitle(title, errors);
  if (!isRealDate(startedOn) || startedOn < "1930-01-01") errors.startedOn = "date";
  if (endedOn && !isRealDate(endedOn)) errors.endedOn = "date";
  else if (endedOn && !errors.startedOn && endedOn < startedOn) errors.endedOn = "endBeforeStart";
  if ((raw.details ?? "").length > 2000) errors.details = "tooLong";
  return {
    errors,
    values: {
      kind: kind ?? "milestone", title, organisation: orNull(raw.organisation), sport: raw.sport === "none" ? null : orNull(raw.sport),
      level: choice(raw.level, RECORD_LEVELS), result: orNull(raw.result), location: orNull(raw.location),
      started_on: startedOn, ended_on: endedOn, details: orNull(raw.details),
      // Injuries never leave the member's own journey, whatever was sent.
      visibility: raw.visibility === "profile" && kind !== "injury" ? "profile" : "private",
    },
  };
}

export function checkGoal(raw: Raw) {
  const errors: Errors = {};
  const title = (raw.title ?? "").trim();
  const targetDate = orNull(raw.targetDate);
  const progress = raw.progress ? Number(raw.progress) : 0;
  checkTitle(title, errors);
  if (targetDate && !isRealDate(targetDate)) errors.targetDate = "date";
  if (!Number.isInteger(progress) || progress < 0 || progress > 100) errors.progress = "progress";
  return {
    errors,
    values: {
      title, category: choice(raw.category, GOAL_CATEGORIES) ?? "other", details: orNull(raw.details),
      target_date: targetDate, progress, status: choice(raw.status, GOAL_STATUSES) ?? "active",
    },
  };
}

export function checkNeed(raw: Raw) {
  const errors: Errors = {};
  const title = (raw.title ?? "").trim();
  const amountText = (raw.amount ?? "").replace(/[,\s₹]/g, "");
  const amount = amountText ? Number(amountText) : null;
  const category = choice(raw.category, NEED_CATEGORIES);
  if (!category) errors.category = "choose";
  checkTitle(title, errors);
  if (amount !== null && (!Number.isInteger(amount) || amount < 1 || amount > 100_000_000)) errors.amount = "amount";
  return {
    errors,
    values: {
      category: category ?? "other", title, details: orNull(raw.details), amount_inr: amount,
      visibility: raw.visibility === "sponsors" ? "sponsors" : "private", status: choice(raw.status, NEED_STATUSES) ?? "open",
    },
  };
}
