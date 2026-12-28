"use server";

import { revalidatePath } from "next/cache";
import { getServerTranslations } from "@/i18n/server";
import { actionError, list, optionalText, text, type ActionResult } from "@/lib/actions/result";
import { createClient } from "@/lib/supabase/server";
import { isClaimType } from "./claims";

export async function submitClaimAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const type = text(form, "type");
  const title = text(form, "title");
  const evidence = list(form, "evidence");
  const fieldErrors: Record<string, string> = {};
  if (!isClaimType(type)) fieldErrors.type = t("verificationModule.form.errors.type");
  if (title.length < 2 || title.length > 200) fieldErrors.title = t("verificationModule.form.errors.title");
  if (evidence.length === 0) fieldErrors.evidence = t("verificationModule.form.errors.evidence");
  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_claim", {
    p_subject_type: type,
    p_title: title,
    p_statement: optionalText(form, "statement") ?? undefined,
    p_evidence_paths: evidence,
  });
  if (error) return actionError("submit_claim", error);
  revalidatePath("/workspace/verification");
  return { ok: true, message: t("verificationModule.form.sent"), redirectTo: `/workspace/verification/${data}` };
}

export async function respondToClarificationAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const response = text(form, "response");
  if (response.length < 3) return { ok: false, fieldErrors: { response: t("verificationModule.detail.replyRequired") } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_to_clarification", {
    p_request_id: text(form, "requestId"),
    p_response: response,
    p_evidence_paths: list(form, "evidence"),
  });
  if (error) return actionError("respond_to_clarification", error);
  revalidatePath("/workspace/verification", "layout");
  return { ok: true, message: t("verificationModule.detail.replySent") };
}

export async function withdrawVerificationAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const supabase = await createClient();
  const { error } = await supabase.rpc("withdraw_verification", { p_request_id: text(form, "requestId") });
  if (error) return actionError("withdraw_verification", error);
  revalidatePath("/workspace/verification", "layout");
  return { ok: true, message: t("verificationModule.detail.withdrawn") };
}
