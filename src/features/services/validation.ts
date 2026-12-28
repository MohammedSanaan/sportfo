import { AGE_GROUPS, MODES, PRICE_UNITS, SERVICE_CATEGORIES } from "./options.ts";

/** Error values are string keys under servicesModule.errors. */
export type FieldErrorKeys = Record<string, string>;
export interface AvailabilityRange { weekday: number; start: string; end: string }

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const isIn = (values: readonly string[], value: string) => values.includes(value);

/** A whole number written by a person ("1,500"), or null. */
export function parseWholeNumber(raw: string): number | null {
  const cleaned = raw.replace(/[,\s₹]/g, "");
  return /^\d{1,9}$/.test(cleaned) ? Number(cleaned) : null;
}

/** Reads the rows the availability editor sends, or an error key. */
export function parseAvailability(raw: string, duration: number): { ranges: AvailabilityRange[] } | { error: string } {
  let rows: unknown;
  try { rows = JSON.parse(raw || "[]"); } catch { return { error: "availability" }; }
  if (!Array.isArray(rows) || rows.length > 28) return { error: "availability" };
  const ranges: AvailabilityRange[] = [];
  for (const row of rows as Array<Partial<AvailabilityRange>>) {
    const { weekday, start = "", end = "" } = row ?? {};
    if (!Number.isInteger(weekday) || weekday! < 0 || weekday! > 6 || !TIME.test(start) || !TIME.test(end)) return { error: "availability" };
    if (minutes(end) - minutes(start) < duration) return { error: "availabilityShort" };
    if (ranges.some((other) => other.weekday === weekday && minutes(start) < minutes(other.end) && minutes(other.start) < minutes(end))) return { error: "availabilityOverlap" };
    ranges.push({ weekday: weekday!, start, end });
  }
  return { ranges };
}

export function parseListing(get: (key: string) => string, getAll: (key: string) => string[]) {
  const errors: FieldErrorKeys = {};
  const between = (key: string, min: number, max: number, code: string) => {
    const value = get(key);
    if (value.length < min || value.length > max) errors[key] = code;
    return value;
  };
  const title = between("title", 5, 120, "title");
  const category = get("category");
  if (!isIn(SERVICE_CATEGORIES, category)) errors.category = "choose";
  const scope = between("scope", 10, 2000, "scope");
  const description = between("description", 20, 5000, "description");
  const age_groups = getAll("ageGroups").filter((value) => isIn(AGE_GROUPS, value));
  if (age_groups.length === 0) errors.ageGroups = "ageGroups";
  const mode = get("mode");
  if (!isIn(MODES, mode)) errors.mode = "choose";
  const online = mode === "online";
  if (!online && !get("state")) errors.state = "choose";
  if (!online && !get("city")) errors.city = "city";
  const price = parseWholeNumber(get("price"));
  if (price === null || price > 10_000_000) errors.price = "price";
  const price_unit = get("priceUnit");
  if (!isIn(PRICE_UNITS, price_unit)) errors.priceUnit = "choose";
  const duration = Number(get("duration"));
  if (!Number.isInteger(duration) || duration < 15 || duration > 480) errors.duration = "choose";
  const availability = parseAvailability(get("availability"), duration || 0);
  if ("error" in availability) errors.availability = availability.error;
  const cancellation_terms = between("cancellationTerms", 5, 2000, "terms");
  const refund_terms = between("refundTerms", 5, 2000, "terms");
  return {
    errors,
    payload: {
      title, category, scope, description, age_groups, mode, price_inr: price, price_unit, duration_minutes: duration, cancellation_terms, refund_terms,
      sports: [...new Set(getAll("sports"))].slice(0, 20),
      city: online ? null : get("city"), state: online ? null : get("state"),
      availability: "ranges" in availability ? availability.ranges : [],
    },
  };
}

export function validateTerms(get: (key: string) => string, startsAtIso: string | null, now = Date.now()): FieldErrorKeys {
  const errors: FieldErrorKeys = {};
  if (!startsAtIso || Date.parse(startsAtIso) <= now) errors.startsAt = "future";
  const duration = Number(get("duration"));
  if (!Number.isInteger(duration) || duration < 15 || duration > 480) errors.duration = "choose";
  if (parseWholeNumber(get("fee")) === null) errors.fee = "price";
  if (!["in_person", "online"].includes(get("mode"))) errors.mode = "choose";
  if (get("mode") === "in_person" && !get("venue")) errors.venue = "venue";
  for (const key of ["scope", "cancellationTerms", "refundTerms"]) {
    if (get(key).length < 5 || get(key).length > 2000) errors[key] = "terms";
  }
  return errors;
}
