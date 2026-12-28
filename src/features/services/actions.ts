"use server";

import { revalidatePath } from "next/cache";
import { getServerTranslations } from "@/i18n/server";
import { actionError, list, optionalText, text, type ActionResult } from "@/lib/actions/result";
import { indiaInputToIso } from "@/lib/format-date";
import { createClient } from "@/lib/supabase/server";
import { SQL_NULL } from "./options";
import { parseListing, parseWholeNumber, validateTerms, type FieldErrorKeys } from "./validation";

type T = Awaited<ReturnType<typeof getServerTranslations>>["t"];

const invalid = (t: T, errors: FieldErrorKeys): NonNullable<ActionResult> => ({
  ok: false,
  message: t("servicesModule.errors.check"),
  fieldErrors: Object.fromEntries(Object.entries(errors).map(([field, key]) => [field, t(`servicesModule.errors.${key}`)])),
});

async function context() {
  const [{ t }, supabase] = await Promise.all([getServerTranslations(), createClient()]);
  return { t, supabase };
}

function refreshRequest(id: string) {
  revalidatePath(`/workspace/services/requests/${id}`);
  revalidatePath("/workspace/services");
}

/** Saves a listing; the button's `intent` decides whether it also goes for review. */
export async function saveServiceAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const id = optionalText(form, "id");
  const { payload, errors } = parseListing((key) => text(form, key), (key) => list(form, key));
  const submit = text(form, "intent") === "submit";
  if (submit && payload.availability.length === 0 && !errors.availability) errors.availability = "availabilityNeeded";
  if (Object.keys(errors).length > 0) return invalid(t, errors);
  const { data, error } = await supabase.rpc("save_service", { p_id: id ?? SQL_NULL, p: payload as never });
  if (error) return actionError("save_service", error);
  revalidatePath("/workspace/services");
  revalidatePath("/services", "layout");
  if (submit) {
    const { error: reviewError } = await supabase.rpc("set_service_status", { p_id: data, p_status: "in_review" });
    // The draft was saved, so go to it: staying on a blank "new" form would
    // create a second copy on the next try.
    if (reviewError) return { ok: true, message: actionError("set_service_status", reviewError).message, redirectTo: "/workspace/services" };
  }
  return { ok: true, message: t(submit ? "servicesModule.form.sentForReview" : "servicesModule.form.saved"), redirectTo: "/workspace/services" };
}

export async function setServiceStatusAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const status = text(form, "status");
  const { error } = await supabase.rpc("set_service_status", { p_id: text(form, "id"), p_status: status });
  if (error) return actionError("set_service_status", error);
  revalidatePath("/workspace/services");
  revalidatePath("/services", "layout");
  return { ok: true, message: t(`servicesModule.listings.done.${status}`) };
}

export async function submitCredentialAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const errors: FieldErrorKeys = {};
  const year = optionalText(form, "issuedYear");
  const years = optionalText(form, "yearsExperience");
  const documents = list(form, "documents");
  if (text(form, "qualification").length < 2) errors.qualification = "qualification";
  if (text(form, "issuer").length < 2) errors.issuer = "issuer";
  if (year && (!/^\d{4}$/.test(year) || Number(year) < 1950 || Number(year) > new Date().getFullYear())) errors.issuedYear = "year";
  if (years && (parseWholeNumber(years) === null || Number(years) > 70)) errors.yearsExperience = "years";
  if (documents.length === 0) errors.documents = "documents";
  if (Object.keys(errors).length > 0) return invalid(t, errors);
  const { error } = await supabase.rpc("submit_service_credential", {
    p_id: optionalText(form, "id") ?? SQL_NULL,
    p_qualification: text(form, "qualification"),
    p_issuer: text(form, "issuer"),
    p_issued_year: (year ? Number(year) : null) as number,
    p_years: (years ? Number(years) : null) as number,
    p_scope: text(form, "scope"),
    p_documents: documents,
  });
  if (error) return actionError("submit_service_credential", error);
  revalidatePath("/workspace/services");
  revalidatePath("/workspace/verification");
  return { ok: true, message: t("servicesModule.credentials.sent") };
}

export async function requestServiceAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const kind = text(form, "kind") === "slot" ? "slot" : "enquiry";
  const message = text(form, "message");
  const slot = optionalText(form, "preferredStart");
  const errors: FieldErrorKeys = {};
  if (kind === "slot" && !slot) errors.preferredStart = "slot";
  if (message.length < 5 || message.length > 2000) errors.message = "message";
  if (Object.keys(errors).length > 0) return invalid(t, errors);
  const { data, error } = await supabase.rpc("request_service", {
    p_listing: text(form, "listingId"),
    p_kind: kind,
    p_message: message,
    p_preferred_start: kind === "slot" ? slot! : undefined,
    p_sport: optionalText(form, "sport") ?? undefined,
    p_for: optionalText(form, "for") ?? undefined,
  });
  if (error) return actionError("request_service", error);
  revalidatePath("/workspace/services");
  return { ok: true, message: t("servicesModule.request.sent"), redirectTo: `/workspace/services/requests/${data}` };
}

export async function messageRequestAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const id = text(form, "id");
  const note = text(form, "note");
  if (!note || note.length > 2000) return invalid(t, { note: "message" });
  const { error } = await supabase.rpc("message_service_request", { p_id: id, p_note: note });
  if (error) return actionError("message_service_request", error);
  refreshRequest(id);
  return { ok: true, message: t("servicesModule.request.messageSent") };
}

export async function proposeTermsAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const id = text(form, "id");
  const startsAt = indiaInputToIso(text(form, "startsAt"));
  const errors = validateTerms((key) => text(form, key), startsAt);
  if (Object.keys(errors).length > 0) return invalid(t, errors);
  const { error } = await supabase.rpc("propose_service_terms", {
    p_id: id,
    p_starts_at: startsAt!,
    p_duration: Number(text(form, "duration")),
    p_fee: parseWholeNumber(text(form, "fee"))!,
    p_scope: text(form, "scope"),
    p_mode: text(form, "mode"),
    p_venue: text(form, "mode") === "online" ? "" : text(form, "venue"),
    p_cancellation: text(form, "cancellationTerms"),
    p_refund: text(form, "refundTerms"),
  });
  if (error) return actionError("propose_service_terms", error);
  refreshRequest(id);
  return { ok: true, message: t("servicesModule.terms.sent") };
}

export async function respondTermsAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const id = text(form, "id");
  const accept = text(form, "decision") === "accept";
  const { error } = await supabase.rpc("respond_service_terms", {
    p_id: id, p_version: Number(text(form, "version")), p_accept: accept, p_note: optionalText(form, "note") ?? undefined,
  });
  if (error) {
    refreshRequest(id);
    return actionError("respond_service_terms", error);
  }
  refreshRequest(id);
  revalidatePath("/workspace/calendar");
  return { ok: true, message: t(accept ? "servicesModule.terms.accepted" : "servicesModule.terms.declined") };
}

export async function advanceRequestAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const id = text(form, "id");
  const action = text(form, "step");
  const { error } = await supabase.rpc("advance_service_request", { p_id: id, p_action: action, p_note: optionalText(form, "note") ?? undefined });
  if (error) return actionError("advance_service_request", error);
  refreshRequest(id);
  revalidatePath("/workspace/calendar");
  return { ok: true, message: t(`servicesModule.request.done.${action}`) };
}

export async function resolveDisputeAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const id = text(form, "id");
  const { error } = await supabase.rpc("resolve_service_dispute", { p_id: id, p_outcome: text(form, "outcome"), p_note: text(form, "note") });
  if (error) return actionError("resolve_service_dispute", error);
  refreshRequest(id);
  return { ok: true, message: t("servicesModule.request.done.resolve") };
}

export async function submitFeedbackAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const id = text(form, "id");
  const rating = Number(text(form, "rating"));
  if (!(rating >= 1 && rating <= 5)) return invalid(t, { rating: "rating" });
  const { error } = await supabase.rpc("submit_service_feedback", { p_request: id, p_rating: rating, p_comment: optionalText(form, "comment") ?? undefined });
  if (error) return actionError("submit_service_feedback", error);
  refreshRequest(id);
  return { ok: true, message: t("servicesModule.feedback.sent") };
}
