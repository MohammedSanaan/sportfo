// Shared by the registration wizard (per step, in the browser) and the
// Server Actions (everything, again). Returns string keys, not text.
export const ORG_KINDS = [
  "academy", "club", "school", "college", "university", "federation", "company", "ngo", "sponsor", "government", "other",
] as const;

export type FieldErrorKeys = Record<string, string>;
type Get = (field: string) => string;

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Accepts "example.org" as typed and returns a full URL, "" when empty, or null when unusable. */
export function normaliseWebsite(value: string): string | null {
  const raw = value.trim();
  if (!raw) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const usable = (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".") && !url.username;
    return usable ? url.toString().replace(/\/$/, "") : null;
  } catch {
    return null;
  }
}

export function validateProfile(get: Get): FieldErrorKeys {
  const errors: FieldErrorKeys = {};
  if (!(ORG_KINDS as readonly string[]).includes(get("kind"))) errors.kind = "chooseKind";
  const name = get("name").trim();
  if (name.length < 2 || name.length > 160) errors.name = "name";
  if (get("tagline").trim().length > 200) errors.tagline = "tooLong";
  if (get("description").trim().length > 5000) errors.description = "tooLong";
  if (normaliseWebsite(get("website")) === null) errors.website = "website";
  return errors;
}

export function validateRepresentative(get: Get): FieldErrorKeys {
  const errors: FieldErrorKeys = {};
  if (get("representativeName").trim().length < 2) errors.representativeName = "representativeName";
  if (!EMAIL.test(get("contactEmail").trim())) errors.contactEmail = "email";
  const phone = get("contactPhone").trim();
  if (phone && !/^\+?[\d\s()-]{8,20}$/.test(phone)) errors.contactPhone = "phone";
  return errors;
}

export function validateTeam(get: Get): FieldErrorKeys {
  const errors: FieldErrorKeys = {};
  const name = get("name").trim();
  if (name.length < 2 || name.length > 120) errors.name = "teamName";
  if (!get("sport").trim()) errors.sport = "sport";
  return errors;
}
