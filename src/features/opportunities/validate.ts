import {
  DOCUMENT_CATEGORIES, EMPLOYMENT_TYPES, GENDERS, MODES, OPPORTUNITY_TYPES, SALARY_PERIODS, type PostingKind,
} from "./posting.ts";

export type PostingInput = {
  title: string; type: string | null; sport: string | null; mode: string; venue: string | null; city: string | null; state: string | null;
  deadline: string | null; starts_on: string | null; ends_on: string | null; openings: number | null; min_age: number | null; max_age: number | null;
  gender: string; description: string | null; requirements: string | null; support_details: string | null; fee_amount: number;
  employment_type: string | null; min_experience: number | null; salary_min: number | null; salary_max: number | null; salary_period: string | null;
  method: string; external_url: string | null; requested_documents: string[];
};

export interface FieldError { key: string; vars?: Record<string, string | number> }
interface Options { kind: PostingKind; complete: boolean; today: string; sports: readonly string[]; states: readonly string[] }

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".");
  } catch {
    return false;
  }
}

// `complete` is the stricter pass used when submitting or editing a live
// listing; drafts may leave most fields empty. Errors are listed in form
// order so the first one is the first field on the page.
export function parsePosting(form: FormData, { kind, complete, today, sports, states }: Options): { data: PostingInput; errors: Record<string, FieldError> } {
  const errors: Record<string, FieldError> = {};
  const fail = (field: string, key: string, vars?: FieldError["vars"]) => { errors[field] ??= { key, vars }; };
  const read = (field: string) => String(form.get(field) ?? "").replace(/\r\n/g, "\n").trim();
  const text = (field: string, max: number) => {
    const value = read(field);
    if (value.length > max) fail(field, "tooLong", { max });
    return value || null;
  };
  const choice = (field: string, allowed: readonly string[], fallback: string | null) => {
    const value = read(field);
    if (!value || value === "any") return fallback;
    if (!allowed.includes(value)) fail(field, "choose");
    return value;
  };
  const integer = (field: string, min: number, max: number) => {
    const value = read(field).replace(/,/g, "");
    if (!value) return null;
    if (!/^\d+$/.test(value) || Number(value) < min || Number(value) > max) { fail(field, "number", { min, max }); return null; }
    return Number(value);
  };
  const date = (field: string) => {
    const value = read(field);
    if (!value) return null;
    if (!isRealDate(value)) { fail(field, "date"); return null; }
    return value;
  };
  const need = (field: string, value: unknown) => { if (complete && !value) fail(field, "required"); };
  const isJob = kind === "job";

  const title = read("title");
  if (title.length < 5 || title.length > 140) fail("title", "title");
  const type = isJob ? null : choice("type", OPPORTUNITY_TYPES, "trial");
  const employment_type = isJob ? choice("employment_type", EMPLOYMENT_TYPES, null) : null;
  if (isJob) need("employment_type", employment_type);
  const sport = choice("sport", sports, null);
  const description = text("description", 6000);
  if (complete && (description?.length ?? 0) < 40) fail("description", "description");

  const mode = choice("mode", MODES, "in_person") ?? "in_person";
  const venue = text("venue", 200);
  const city = text("city", 120);
  const state = choice("state", states, null);
  if (mode !== "online") { need("city", city); need("state", state); }
  const deadline = date("deadline");
  need("deadline", deadline);
  if (complete && deadline && deadline < today) fail("deadline", "deadline");
  const starts_on = date("starts_on");
  const ends_on = date("ends_on");
  if (starts_on && ends_on && ends_on < starts_on) fail("ends_on", "dates");

  const requirements = text("requirements", 4000);
  need("requirements", requirements);
  const min_age = integer("min_age", isJob ? 14 : 4, 100) ?? (isJob ? 18 : null);
  const max_age = integer("max_age", 4, 100);
  if (min_age !== null && max_age !== null && max_age < min_age) fail("max_age", "ages");
  const gender = choice("gender", GENDERS, "any") ?? "any";
  const min_experience = isJob ? integer("min_experience", 0, 40) : null;
  const openings = integer("openings", 1, 10000);

  const fee_amount = isJob ? 0 : (integer("fee_amount", 0, 10_000_000) ?? 0);
  const salary_min = isJob ? integer("salary_min", 0, 1_000_000_000) : null;
  const salary_max = isJob ? integer("salary_max", 0, 1_000_000_000) : null;
  if (salary_min !== null && salary_max !== null && salary_max < salary_min) fail("salary_max", "salary");
  const salary_period = salary_min !== null || salary_max !== null ? choice("salary_period", SALARY_PERIODS, "month") : null;
  const support_details = text("support_details", 1000);

  const method = read("method") === "external" ? "external" : "in_app";
  const external_url = method === "external" ? text("external_url", 500) : null;
  if (method === "external") {
    need("external_url", external_url);
    if (external_url && !isHttpUrl(external_url)) fail("external_url", "url");
  }
  const requested_documents = form.getAll("requested_documents").map(String).filter((value) => (DOCUMENT_CATEGORIES as readonly string[]).includes(value));

  return {
    data: {
      title, type, sport, mode, venue, city, state, deadline, starts_on, ends_on, openings, min_age, max_age, gender, description, requirements,
      support_details, fee_amount, employment_type, min_experience, salary_min, salary_max, salary_period, method, external_url, requested_documents,
    },
    errors,
  };
}
