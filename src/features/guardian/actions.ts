"use server";

import { revalidatePath } from "next/cache";
import { getServerTranslations } from "@/i18n/server";
import { actionError, list, optionalText, text, type ActionResult } from "@/lib/actions/result";
import { createClient } from "@/lib/supabase/server";

const HOME = "/workspace/guardian";

/** Shown once; only its hash is stored. */
export type CodeResult = (NonNullable<ActionResult> & { code?: string; expiresAt?: string }) | null;

type RpcOutcome = { ok: boolean; message?: string; field?: string; link_id?: string | null; is_guardian?: boolean };

export async function createInviteAction(_prev: CodeResult, form: FormData): Promise<CodeResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_guardian_invite", { p_relationship: optionalText(form, "relationship") ?? undefined });
  if (error) return actionError("create_guardian_invite", error);
  revalidatePath(HOME);
  const { code, expires_at } = data as { code: string; expires_at: string };
  return { ok: true, code, expiresAt: expires_at };
}

export async function cancelInviteAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await Promise.all([createClient(), getServerTranslations()]);
  const { error } = await supabase.rpc("cancel_guardian_invite", { p_invite: text(form, "id") });
  if (error) return actionError("cancel_guardian_invite", error);
  revalidatePath(HOME);
  return { ok: true, message: t("guardianModule.invites.cancelled") };
}

export async function redeemCodeAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await Promise.all([createClient(), getServerTranslations()]);
  const code = text(form, "code");
  if (!code) return { ok: false, fieldErrors: { code: t("guardianModule.redeem.codeRequired") } };
  const { data, error } = await supabase.rpc("redeem_guardian_code", { p_code: code, p_relationship: optionalText(form, "relationship") ?? undefined });
  if (error) return actionError("redeem_guardian_code", error);
  const outcome = data as RpcOutcome;
  if (!outcome.ok) return outcome.field ? { ok: false, fieldErrors: { [outcome.field]: outcome.message ?? "" } } : { ok: false, message: outcome.message };
  revalidatePath(HOME, "layout");
  return { ok: true, message: t("guardianModule.redeem.done"), redirectTo: outcome.is_guardian ? `${HOME}/${outcome.link_id}` : HOME };
}

export async function submitEvidenceAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await Promise.all([createClient(), getServerTranslations()]);
  const evidence = list(form, "evidence");
  if (evidence.length === 0) return { ok: false, message: t("guardianModule.file.required") };
  const { error } = await supabase.rpc("submit_guardian_evidence", { p_link: text(form, "linkId"), p_evidence: evidence, p_statement: optionalText(form, "statement") ?? undefined });
  if (error) return actionError("submit_guardian_evidence", error);
  revalidatePath(HOME, "layout");
  return { ok: true, message: t("guardianModule.child.evidence.sent") };
}

export async function grantConsentAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t, locale }] = await Promise.all([createClient(), getServerTranslations()]);
  const purposes = list(form, "purpose");
  if (purposes.length === 0) return { ok: false, message: t("guardianModule.child.consent.chooseOne") };
  if (form.get("confirm") !== "yes") return { ok: false, fieldErrors: { confirm: t("guardianModule.child.consent.confirmRequired") } };
  const { error } = await supabase.rpc("grant_guardian_consent", {
    p_link: text(form, "linkId"), p_purposes: purposes, p_notice_version: text(form, "noticeVersion"), p_language: locale,
  });
  if (error) return actionError("grant_guardian_consent", error);
  revalidatePath("/workspace", "layout");
  return { ok: true, message: t("guardianModule.child.consent.granted") };
}

export async function withdrawConsentAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await Promise.all([createClient(), getServerTranslations()]);
  const { error } = await supabase.rpc("withdraw_guardian_consent", { p_child: text(form, "childId"), p_purpose: text(form, "purpose") });
  if (error) return actionError("withdraw_guardian_consent", error);
  revalidatePath("/workspace", "layout");
  return { ok: true, message: t("guardianModule.child.consent.withdrawn") };
}

export async function endLinkAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await Promise.all([createClient(), getServerTranslations()]);
  const { error } = await supabase.rpc("end_guardian_link", { p_link: text(form, "linkId") });
  if (error) return actionError("end_guardian_link", error);
  // No revalidatePath: it would re-render this page, whose link has now ended,
  // and unmount the form before it could redirect. The next page reads fresh.
  return { ok: true, message: t("guardianModule.child.ended"), redirectTo: HOME };
}

export async function requestDobCorrectionAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await Promise.all([createClient(), getServerTranslations()]);
  const dob = text(form, "dateOfBirth");
  const reason = text(form, "reason");
  const evidence = list(form, "evidence");
  const fieldErrors: Record<string, string> = {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) fieldErrors.dateOfBirth = t("guardianModule.dob.requestedRequired");
  if (reason.length < 5) fieldErrors.reason = t("guardianModule.dob.reasonRequired");
  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  if (evidence.length === 0) return { ok: false, message: t("guardianModule.file.required") };
  const { error } = await supabase.rpc("request_dob_correction", { p_user: text(form, "userId"), p_dob: dob, p_reason: reason, p_evidence: evidence });
  if (error) return actionError("request_dob_correction", error);
  revalidatePath(HOME, "layout");
  return { ok: true, message: t("guardianModule.dob.sent") };
}

export async function leaveInstitutionAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await Promise.all([createClient(), getServerTranslations()]);
  const { error } = await supabase.rpc("leave_institution_record", { p_id: text(form, "id") });
  if (error) return actionError("leave_institution_record", error);
  revalidatePath(HOME);
  return { ok: true, message: t("guardianModule.institutions.left") };
}
