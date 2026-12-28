import { parseWholeNumber, type FieldErrorKeys } from "../services/validation.ts";
import { NEED_CATEGORIES } from "./options.ts";

type Get = (key: string) => string;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isCategory = (value: string) => (NEED_CATEGORIES as readonly string[]).includes(value);

/** Error values are string keys under supportModule.errors. */
export function parseProgramme(get: Get, getAll: (key: string) => string[], today: string) {
  const errors: FieldErrorKeys = {};
  const between = (key: string, min: number, max: number, code: string) => {
    const value = get(key);
    if (value.length < min || value.length > max) errors[key] = code;
    return value;
  };
  const age = (key: string) => {
    const raw = get(key);
    if (!raw) return null;
    const value = parseWholeNumber(raw);
    if (value === null || value < 4 || value > 100) errors[key] = "age";
    return value;
  };
  const title = between("title", 5, 140, "title");
  const description = between("description", 20, 5000, "description");
  const terms = between("terms", 20, 5000, "terms");
  const need_categories = getAll("needCategories").filter(isCategory);
  if (need_categories.length === 0) errors.needCategories = "needCategories";
  const min_age = age("minAge");
  const max_age = age("maxAge");
  if (min_age !== null && max_age !== null && min_age > max_age) errors.maxAge = "ageOrder";
  const budget = parseWholeNumber(get("budget"));
  if (!budget) errors.budget = "amount";
  const cap = parseWholeNumber(get("cap"));
  if (!cap) errors.cap = "amount";
  else if (budget && cap > budget) errors.cap = "capAboveBudget";
  const deadline = get("deadline");
  if (!DATE.test(deadline) || deadline < today) errors.deadline = "deadline";
  return {
    errors,
    payload: {
      title, description, terms, need_categories, min_age, max_age, deadline, budget_inr: budget, per_person_cap_inr: cap,
      other_criteria: get("otherCriteria").slice(0, 2000) || null,
      sports: [...new Set(getAll("sports"))].slice(0, 30), states: [...new Set(getAll("states"))].slice(0, 40),
    },
  };
}

export function validateApplication(get: Get, cap: number): FieldErrorKeys {
  const errors: FieldErrorKeys = {};
  if (!isCategory(get("category"))) errors.category = "choose";
  if (get("title").length < 3 || get("title").length > 160) errors.title = "needTitle";
  const amount = parseWholeNumber(get("amount"));
  if (!amount) errors.amount = "amount";
  else if (amount > cap) errors.amount = "aboveCap";
  if (get("acceptTerms") !== "on") errors.acceptTerms = "acceptTerms";
  if (get("shareConsent") !== "on") errors.shareConsent = "shareConsent";
  return errors;
}

export function validateRecord(get: Get, documents: string[], today: string): FieldErrorKeys {
  const errors: FieldErrorKeys = {};
  const stage = get("stage");
  if (stage !== "note" && !parseWholeNumber(get("amount"))) errors.amount = "amount";
  if (!DATE.test(get("date")) || get("date") > today) errors.date = "recordDate";
  if (stage !== "received" && !get("note")) errors.note = "recordNote";
  if (stage === "utilised" && documents.length === 0) errors.documents = "receipt";
  return errors;
}
