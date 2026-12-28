"use server";

import { revalidatePath } from "next/cache";
import { getServerTranslations } from "@/i18n/server";
import { actionError, list, text, type ActionResult } from "@/lib/actions/result";
import { indiaInputToIso } from "@/lib/format-date";
import { createClient } from "@/lib/supabase/server";
import type { Decision } from "./status";

const DECISIONS: Decision[] = ["shortlisted", "interview", "accepted", "rejected"];

export async function submitApplicationAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const coverNote = text(form, "coverNote").replace(/\r\n/g, "\n");
  const fieldErrors: Record<string, string> = {};
  if (coverNote.length > 3000) fieldErrors.coverNote = t("jobsModule.apply.coverError");
  if (!form.has("consent")) fieldErrors.consent = t("jobsModule.apply.consentError");
  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_application", {
    p_posting: text(form, "postingId"), p_fields: list(form, "fields"), p_documents: list(form, "documents"), p_cover_note: coverNote, p_consent: true,
  });
  if (error) return actionError("submit_application", error);
  revalidatePath("/workspace/applications");
  revalidatePath("/opportunities", "layout");
  revalidatePath("/jobs", "layout");
  return { ok: true, message: t("jobsModule.apply.sent"), redirectTo: `/workspace/applications/${data}` };
}

export async function withdrawApplicationAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const supabase = await createClient();
  const { error } = await supabase.rpc("withdraw_application", { p_id: text(form, "id"), p_reason: text(form, "reason").slice(0, 2000) });
  if (error) return actionError("withdraw_application", error);
  revalidatePath("/workspace/applications", "layout");
  return { ok: true, message: t("jobsModule.applications.withdrawn") };
}

export async function decideApplicationAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const status = DECISIONS.find((value) => value === text(form, "status"));
  if (!status) return { ok: false, message: t("opportunitiesModule.errors.check") };
  const note = text(form, "note");
  if (note.length > 2000) return { ok: false, fieldErrors: { note: t("opportunitiesModule.errors.tooLong", { max: 2000 }) } };
  if (text(form, "noteRequired") === "1" && !note) return { ok: false, fieldErrors: { note: t("jobsModule.board.noteRequired") } };
  const interviewAt = status === "interview" ? indiaInputToIso(text(form, "interviewAt")) : null;
  if (status === "interview" && (!interviewAt || new Date(interviewAt).getTime() < Date.now())) {
    return { ok: false, fieldErrors: { interviewAt: t("jobsModule.board.timeError") } };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_application_status", {
    p_id: text(form, "id"), p_status: status, p_note: note,
    ...(interviewAt ? { p_interview_at: interviewAt, p_interview_location: text(form, "interviewLocation").slice(0, 300) } : {}),
  });
  if (error) return actionError("set_application_status", error);
  revalidatePath("/workspace/organisations", "layout");
  return { ok: true, message: t("jobsModule.board.updated") };
}

export async function addApplicationNoteAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const body = text(form, "body");
  if (!body || body.length > 2000) return { ok: false, fieldErrors: { body: t("jobsModule.board.noteError") } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_application_note", { p_id: text(form, "id"), p_body: body });
  if (error) return actionError("add_application_note", error);
  revalidatePath("/workspace/organisations", "layout");
  return { ok: true, message: t("jobsModule.board.noteSaved") };
}

/** Opens a conversation: records why the two may talk, then hands over to messages. */
export async function contactApplicantAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("contact_applicant", { p_id: text(form, "id") });
  if (error) return actionError("contact_applicant", error);
  const query = new URLSearchParams({ to: data, type: text(form, "kind") === "job" ? "job" : "opportunity", id: text(form, "postingId") });
  return { ok: true, redirectTo: `/workspace/messages/new?${query}` };
}
