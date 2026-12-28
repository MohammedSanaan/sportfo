import { indiaInputToIso } from "../../lib/format-date.ts";

export interface CategoryInput {
  id: string | null;
  name: string;
  discipline: string | null;
  gender: string;
  min_age: number | null;
  max_age: number | null;
  capacity: number | null;
  fee_inr: number;
}

export type EventFormErrors = Record<string, string>;

const GENDERS = ["open", "female", "male"];

/**
 * Reads the organiser's form. Error values are keys under
 * eventsModule.form.errors, so this stays free of wording.
 */
export function parseEventForm(form: FormData) {
  const errors: EventFormErrors = {};
  const get = (key: string) => String(form.get(key) ?? "").trim();
  const optional = (key: string) => get(key) || null;
  const whole = (key: string, min: number, max: number): number | null => {
    const raw = get(key);
    if (!raw) return null;
    const value = Number(raw);
    if (!Number.isInteger(value) || value < min || value > max) {
      errors[key] = "number";
      return null;
    }
    return value;
  };
  const moment = (key: string, required: boolean) => {
    const iso = indiaInputToIso(get(key));
    if (!iso && (required || get(key))) errors[key] = "date";
    return iso;
  };

  // In page order: the form focuses the first error.
  if (get("title").length < 3) errors.title = "title";
  if (!get("sport")) errors.sport = "sport";
  const isOnline = get("mode") === "online";
  const details = {
    title: get("title"),
    sport: get("sport"),
    summary: optional("summary"),
    description: optional("description"),
    starts_at: moment("starts_at", true),
    ends_at: moment("ends_at", true),
    registration_opens_at: moment("registration_opens_at", false),
    registration_closes_at: moment("registration_closes_at", true),
    is_online: isOnline,
    venue_name: isOnline ? null : optional("venue_name"),
    address: isOnline ? null : optional("address"),
    city: isOnline ? null : optional("city"),
    state: isOnline ? null : optional("state"),
    joining_details: optional("joining_details"),
    eligibility: optional("eligibility"),
    rules: optional("rules"),
    terms: optional("terms"),
    approval_mode: get("approval_mode") === "manual" ? "manual" : "auto",
    waitlist_enabled: get("waitlist_enabled") === "on",
    contact_user_id: optional("contact_user_id"),
  };
  if (details.starts_at && details.ends_at && details.ends_at < details.starts_at) errors.ends_at = "endBeforeStart";
  if (details.registration_closes_at && details.ends_at && details.registration_closes_at > details.ends_at) errors.registration_closes_at = "closesAfterEnd";
  if (details.registration_opens_at && details.registration_closes_at && details.registration_opens_at >= details.registration_closes_at) {
    errors.registration_opens_at = "opensAfterClose";
  }

  const categories: CategoryInput[] = form.getAll("category_key").map(String).map((key) => {
    const at = (field: string) => `c${key}_${field}`;
    const min_age = whole(at("min_age"), 3, 100);
    const max_age = whole(at("max_age"), 3, 100);
    if (min_age && max_age && min_age > max_age) errors[at("max_age")] = "ageOrder";
    if (!get(at("name"))) errors[at("name")] = "categoryName";
    return {
      id: optional(at("id")),
      name: get(at("name")),
      discipline: optional(at("discipline")),
      gender: GENDERS.includes(get(at("gender"))) ? get(at("gender")) : "open",
      min_age,
      max_age,
      capacity: whole(at("capacity"), 1, 100000),
      fee_inr: whole(at("fee_inr"), 0, 1000000) ?? 0,
    };
  });
  return { details, categories, errors };
}

export interface ResultInput {
  registration_id: string;
  outcome: string;
  placement: number | null;
  mark: string | null;
  note: string | null;
}

/** Rows for one category's result sheet. Untouched rows are left out by the database. */
export function parseResultsForm(form: FormData): { results: ResultInput[]; errors: EventFormErrors } {
  const errors: EventFormErrors = {};
  const results = form.getAll("registration").map(String).map((id) => {
    const raw = String(form.get(`placement_${id}`) ?? "").trim();
    const placement = raw ? Number(raw) : null;
    if (placement !== null && (!Number.isInteger(placement) || placement < 1 || placement > 100000)) errors[`placement_${id}`] = "number";
    return {
      registration_id: id,
      outcome: String(form.get(`outcome_${id}`) ?? "finished"),
      placement,
      mark: String(form.get(`mark_${id}`) ?? "").trim() || null,
      note: String(form.get(`note_${id}`) ?? "").trim() || null,
    };
  });
  return { results, errors };
}
