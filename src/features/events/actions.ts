"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServerTranslations } from "@/i18n/server";
import { actionError, list, optionalText, text, type ActionResult } from "@/lib/actions/result";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/supabase";
import { parseEventForm, parseResultsForm } from "./event-form";

// Every action only shapes input: the RPCs check who is asking, whether the
// change is allowed now, and write the audit entry and notifications.

async function context() {
  const [{ t }, supabase] = await Promise.all([getServerTranslations(), createClient()]);
  return { t, supabase };
}

const eventBase = (form: FormData) => `/workspace/organisations/${encodeURIComponent(text(form, "orgSlug"))}/events`;

function refreshEvent() {
  revalidatePath("/workspace/organisations/[orgSlug]/events", "layout");
  revalidatePath("/events", "layout");
}

function refreshMine() {
  revalidatePath("/workspace/events", "layout");
  revalidatePath("/workspace/calendar", "layout");
  revalidatePath("/events", "layout");
}

export async function saveEventAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const { details, categories, errors } = parseEventForm(form);
  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      message: t("eventsModule.form.fixErrors"),
      fieldErrors: Object.fromEntries(Object.entries(errors).map(([field, key]) => [field, t(`eventsModule.form.errors.${key}`)])),
    };
  }
  const { data, error } = await supabase
    .rpc("save_event", {
      p_org: text(form, "orgId"),
      // Null means "create"; the generated type doesn't model that.
      p_event: optionalText(form, "eventId") as string,
      p_details: details as unknown as Json,
      p_categories: categories as unknown as Json,
    })
    .single();
  if (error) return actionError("save_event", error);
  refreshEvent();
  return { ok: true, message: t("eventsModule.form.saved"), redirectTo: `${eventBase(form)}/${data.event_id}` };
}

export async function eventStateAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const p_event = text(form, "eventId");
  const run = {
    submit: () => supabase.rpc("submit_event", { p_event }),
    recall: () => supabase.rpc("recall_event", { p_event }),
    complete: () => supabase.rpc("complete_event", { p_event }),
    delete: () => supabase.rpc("delete_event_draft", { p_event }),
    cancel: () => supabase.rpc("cancel_event", { p_event, p_reason: text(form, "reason") }),
  };
  const messages = { submit: "submitted", recall: "recalled", complete: "completed", cancel: "cancelled" };
  const step = text(form, "step") as keyof typeof run;
  if (!Object.hasOwn(run, step)) return actionError("event state", null);
  const { error } = await run[step]();
  if (error) return actionError(`event ${step}`, error);
  refreshEvent();
  // The deleted event's page would 404 before the form could navigate.
  if (step === "delete") redirect(eventBase(form));
  return { ok: true, message: t(`eventsModule.overview.${messages[step]}`) };
}

export async function registerAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const fieldErrors: Record<string, string> = {};
  if (!text(form, "category")) fieldErrors.category = t("eventsModule.register.chooseError");
  if (text(form, "terms") !== "on") fieldErrors.terms = t("eventsModule.register.termsError");
  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  const { data, error } = await supabase.rpc("register_for_event", {
    p_category: text(form, "category"),
    p_terms_version: Number(text(form, "termsVersion")),
    p_participant: optionalText(form, "participant") ?? undefined,
    p_note: optionalText(form, "note") ?? undefined,
  });
  if (error) return actionError("register_for_event", error);
  refreshMine();
  return { ok: true, message: t("eventsModule.register.done"), redirectTo: `/workspace/events/${data}` };
}

export async function withdrawAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const { error } = await supabase.rpc("withdraw_event_registration", { p_registration: text(form, "registrationId") });
  if (error) return actionError("withdraw_event_registration", error);
  refreshMine();
  return { ok: true, message: t("eventsModule.confirmation.withdrawn") };
}

export async function askOrganiserAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { supabase } = await context();
  const eventId = text(form, "eventId");
  const { data, error } = await supabase.rpc("request_event_contact", { p_event: eventId });
  if (error) return actionError("request_event_contact", error);
  return { ok: true, redirectTo: `/workspace/messages/new?to=${data}&type=event&id=${eventId}` };
}

export async function decideRegistrationsAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const ids = list(form, "registration");
  if (ids.length === 0) return { ok: false, message: t("eventsModule.registrants.nobody") };
  const { data, error } = await supabase.rpc("decide_event_registrations", {
    p_event: text(form, "eventId"),
    p_registrations: ids,
    p_status: text(form, "decision"),
    p_note: optionalText(form, "note") ?? undefined,
  });
  if (error) return actionError("decide_event_registrations", error);
  refreshEvent();
  return { ok: true, message: data === 1 ? t("eventsModule.registrants.decidedOne") : t("eventsModule.registrants.decided", { count: data }) };
}

export async function checkInAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const present = text(form, "present") === "true";
  const { error } = await supabase.rpc("set_event_check_in", { p_registration: text(form, "registrationId"), p_present: present });
  if (error) return actionError("set_event_check_in", error);
  refreshEvent();
  return { ok: true, message: t(present ? "eventsModule.registrants.checkedInToast" : "eventsModule.registrants.checkInUndone") };
}

export async function recordPaymentAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const { error } = await supabase.rpc("record_event_payment", {
    p_registration: text(form, "registrationId"),
    p_status: text(form, "status"),
    p_method: optionalText(form, "method") ?? undefined,
    p_note: optionalText(form, "note") ?? undefined,
  });
  if (error) return actionError("record_event_payment", error);
  refreshEvent();
  return { ok: true, message: t("eventsModule.registrants.paymentSaved") };
}

export async function announceAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const category = text(form, "category");
  const { data, error } = await supabase.rpc("announce_to_event", {
    p_event: text(form, "eventId"),
    p_title: text(form, "title"),
    p_body: text(form, "body"),
    p_category: category && category !== "all" ? category : undefined,
    p_audience: text(form, "audience") === "all" ? "all" : "confirmed",
  });
  if (error) return actionError("announce_to_event", error);
  refreshEvent();
  return { ok: true, message: t("eventsModule.registrants.sent", { count: data }) };
}

export async function saveResultsAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const { results, errors } = parseResultsForm(form);
  const fieldErrors = Object.fromEntries(Object.entries(errors).map(([field, key]) => [field, t(`eventsModule.form.errors.${key}`)]));
  if (!text(form, "source")) fieldErrors.source = t("eventsModule.results.sourceError");
  if (text(form, "published") === "true" && !text(form, "reason")) fieldErrors.reason = t("eventsModule.results.reasonError");
  if (Object.keys(fieldErrors).length > 0) return { ok: false, message: t("eventsModule.form.fixErrors"), fieldErrors };
  const { data, error } = await supabase.rpc("save_event_results", {
    p_category: text(form, "categoryId"),
    p_source: text(form, "source"),
    p_source_detail: text(form, "sourceDetail"),
    p_results: results as unknown as Json,
    p_reason: optionalText(form, "reason") ?? undefined,
  });
  if (error) return actionError("save_event_results", error);
  refreshEvent();
  return { ok: true, message: t(data > 0 ? "eventsModule.results.saved" : "eventsModule.results.unchanged") };
}

export async function publishResultsAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const { error } = await supabase.rpc("publish_event_results", { p_category: text(form, "categoryId") });
  if (error) return actionError("publish_event_results", error);
  refreshEvent();
  return { ok: true, message: t("eventsModule.results.publishedToast") };
}

export async function verifyResultsAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const { error } = await supabase.rpc("request_event_results_verification", {
    p_category: text(form, "categoryId"),
    p_statement: text(form, "statement"),
    p_evidence: list(form, "evidence"),
  });
  if (error) return actionError("request_event_results_verification", error);
  refreshEvent();
  return { ok: true, message: t("eventsModule.results.verifySent") };
}
