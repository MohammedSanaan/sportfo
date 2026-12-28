"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServerTranslations } from "@/i18n/server";
import { actionError, list, optionalText, text, type ActionResult } from "@/lib/actions/result";
import { todayInIndia } from "@/lib/format-date";
import { createClient } from "@/lib/supabase/server";
import { SQL_NULL } from "@/features/services/options";
import { parseWholeNumber, type FieldErrorKeys } from "@/features/services/validation";
import { parseProgramme, validateApplication, validateRecord } from "./validation";

type T = Awaited<ReturnType<typeof getServerTranslations>>["t"];

const invalid = (t: T, errors: FieldErrorKeys): NonNullable<ActionResult> => ({
  ok: false,
  message: t("servicesModule.errors.check"),
  fieldErrors: Object.fromEntries(Object.entries(errors).map(([field, key]) => [field, t(`supportModule.errors.${key}`)])),
});

async function context() {
  const [{ t }, supabase] = await Promise.all([getServerTranslations(), createClient()]);
  return { t, supabase };
}

function refresh() {
  revalidatePath("/workspace/support", "layout");
  revalidatePath("/workspace/organisations/[orgSlug]/support", "layout");
}

export async function saveProgrammeAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const { payload, errors } = parseProgramme((key) => text(form, key), (key) => list(form, key), todayInIndia());
  if (Object.keys(errors).length > 0) return invalid(t, errors);
  const { data, error } = await supabase.rpc("save_support_programme", { p_id: optionalText(form, "id") ?? SQL_NULL, p_org: text(form, "orgId"), p: payload as never });
  if (error) return actionError("save_support_programme", error);
  const redirectTo = `/workspace/organisations/${encodeURIComponent(text(form, "orgSlug"))}/support/${data}`;
  const submit = text(form, "intent") === "submit";
  if (submit) {
    const { error: reviewError } = await supabase.rpc("set_support_programme_status", { p_id: data, p_status: "in_review" });
    // The draft was saved; leaving the blank form avoids a second copy.
    if (reviewError) return { ok: true, message: actionError("set_support_programme_status", reviewError).message, redirectTo };
  }
  refresh();
  return { ok: true, message: t(submit ? "supportModule.form.sentForReview" : "supportModule.form.saved"), redirectTo };
}

export async function setProgrammeStatusAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const status = text(form, "status");
  const { error } = await supabase.rpc("set_support_programme_status", { p_id: text(form, "id"), p_status: status });
  if (error) return actionError("set_support_programme_status", error);
  refresh();
  return { ok: true, message: t(`supportModule.manage.done.${status}`) };
}

export async function applyForSupportAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const programmeId = text(form, "programmeId");
  const { data: programme } = await supabase.from("support_programmes").select("per_person_cap_inr").eq("id", programmeId).maybeSingle();
  const errors = validateApplication((key) => text(form, key), programme?.per_person_cap_inr ?? Infinity);
  if (Object.keys(errors).length > 0) return invalid(t, errors);
  const { data, error } = await supabase.rpc("apply_for_support", {
    p_programme: programmeId,
    p_need_id: optionalText(form, "needId") ?? SQL_NULL,
    p_category: text(form, "category"),
    p_title: text(form, "title"),
    p_details: text(form, "details").slice(0, 2000),
    p_amount: parseWholeNumber(text(form, "amount"))!,
    p_accept_terms: true,
    p_share_consent: true,
    p_for: optionalText(form, "for") ?? undefined,
  });
  if (error) return actionError("apply_for_support", error);
  refresh();
  // The refreshed page swaps the form for a link, so a client-side redirect would never run.
  redirect(`/workspace/support/applications/${data}`);
}

export async function updateApplicationAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const step = text(form, "step");
  const { error } = await supabase.rpc("update_support_application", { p_id: text(form, "id"), p_action: step, p_note: optionalText(form, "note") ?? undefined });
  if (error) return actionError("update_support_application", error);
  refresh();
  return { ok: true, message: t(`supportModule.application.done.${step}`) };
}

export async function commitSupportAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const amount = parseWholeNumber(text(form, "amount"));
  if (!amount) return invalid(t, { amount: "amount" });
  const { error } = await supabase.rpc("commit_support", { p_id: text(form, "id"), p_amount: amount, p_note: optionalText(form, "note") ?? undefined });
  if (error) return actionError("commit_support", error);
  refresh();
  return { ok: true, message: t("supportModule.application.done.commit") };
}

export async function releaseSupportAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const { error } = await supabase.rpc("release_support", { p_id: text(form, "id"), p_reason: text(form, "note") });
  if (error) return actionError("release_support", error);
  refresh();
  return { ok: true, message: t("supportModule.application.done.release") };
}

export async function recordSupportAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t, supabase } = await context();
  const documents = list(form, "documents");
  const errors = validateRecord((key) => text(form, key), documents, todayInIndia());
  if (Object.keys(errors).length > 0) return invalid(t, errors);
  const stage = text(form, "stage");
  const { error } = await supabase.rpc("record_support", {
    p_id: text(form, "id"), p_stage: stage, p_amount: (stage === "note" ? null : parseWholeNumber(text(form, "amount"))) as number,
    p_date: text(form, "date"), p_note: text(form, "note"), p_documents: documents,
  });
  if (error) return actionError("record_support", error);
  refresh();
  return { ok: true, message: t("supportModule.application.done.record") };
}
