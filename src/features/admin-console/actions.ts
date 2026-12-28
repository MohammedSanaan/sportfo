"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getServerTranslations } from "@/i18n/server";
import { actionError, list, optionalText, text, type ActionResult } from "@/lib/actions/result";
import { indiaInputToIso, todayInIndia } from "@/lib/format-date";
import { SPORTS_TAG } from "@/lib/sports/server";
import { createClient } from "@/lib/supabase/server";
import { dateParam, isUuid } from "./query";

type RpcError = { code?: string; message?: string } | null;

// Every write in the console ends the same way: refresh the console's
// lists and counts, then confirm in plain words.
async function finish(context: string, error: RpcError, messageKey: string, redirectTo?: string): Promise<ActionResult> {
  if (error) return actionError(context, error);
  revalidatePath("/admin", "layout");
  const { t } = await getServerTranslations();
  return { ok: true, message: t(`adminModule.${messageKey}`), redirectTo };
}

async function fieldError(field: string, key: string): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  return { ok: false, fieldErrors: { [field]: t(`adminModule.${key}`) } };
}

export async function assignVerificationAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const assign = text(form, "assign") === "true";
  const supabase = await createClient();
  const { error } = await supabase.rpc("assign_verification", { p_request_id: text(form, "id"), p_assign: assign });
  return finish("assign_verification", error, assign ? "assignee.taken" : "assignee.released");
}

export async function decideVerificationAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const status = text(form, "decision");
  const note = text(form, "note");
  if (["clarification", "rejected", "revoked"].includes(status) && note.length < 3) return fieldError("note", "verification.decide.noteRequired");
  let expires: string | undefined;
  if (status === "verified" && text(form, "expires")) {
    expires = dateParam(text(form, "expires"));
    if (!expires || expires < todayInIndia()) return fieldError("expires", "verification.decide.expiresInvalid");
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_verification", { p_request_id: text(form, "id"), p_status: status, p_reason: note || undefined, p_expires_at: expires });
  return finish("decide_verification", error, `verification.decide.done.${status}`);
}

export async function decideReviewAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const status = text(form, "decision");
  const reason = text(form, "reason");
  if (status !== "approved" && reason.length < 3) return fieldError("reason", "reasonRequired");
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_review", { p_review_id: text(form, "id"), p_status: status, p_reason: reason || undefined });
  return finish("decide_review", error, `review.done.${status}`);
}

export async function triageReportAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const action = text(form, "action");
  const supabase = await createClient();
  const { error } = await supabase.rpc("triage_report", { p_report_id: text(form, "id"), p_action: action });
  const messages: Record<string, string> = { assign: "assignee.taken", release: "assignee.released", investigate: "reports.investigating", reopen: "reports.reopened" };
  return finish("triage_report", error, messages[action]);
}

export async function resolveReportAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const outcome = text(form, "outcome");
  const resolution = text(form, "resolution");
  if (resolution.length < 3) return fieldError("resolution", "reasonRequired");
  const acted = outcome === "actioned";
  const supabase = await createClient();
  const { error } = await supabase.rpc("resolve_report", {
    p_report_id: text(form, "id"), p_outcome: outcome, p_resolution: resolution,
    p_take_down: acted && form.has("takeDown"), p_suspend_organisation: acted && form.has("suspendOrganisation"),
  });
  return finish("resolve_report", error, `reports.resolve.${acted ? "actioned" : "dismissed"}`);
}

export async function organisationStatusAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const status = text(form, "status");
  const reason = text(form, "reason");
  if (reason.length < 3) return fieldError("reason", "reasonRequired");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_organisation_status", { p_org: text(form, "id"), p_status: status, p_reason: reason });
  return finish("set_organisation_status", error, `reports.organisation.${status === "active" ? "reinstated" : "suspended"}`);
}

export async function memberSuspensionAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const reason = text(form, "reason");
  if (reason.length < 3) return fieldError("reason", "reasonRequired");
  const days = Number.parseInt(text(form, "days"), 10);
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_member_suspension", { p_user: text(form, "id"), p_days: days, p_reason: reason });
  return finish("set_member_suspension", error, days === 0 ? "reports.suspend.lifted" : "reports.suspend.done");
}

export async function conversationLockAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const reason = text(form, "reason");
  if (reason.length < 3) return fieldError("reason", "reasonRequired");
  const locked = text(form, "locked") === "true";
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_conversation_lock", { p_conversation: text(form, "id"), p_locked: locked, p_reason: reason });
  return finish("set_conversation_lock", error, locked ? "reports.messages.locked" : "reports.messages.unlocked");
}

export async function setRoleAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const grant = text(form, "grant") === "true";
  const role = text(form, "role");
  const reason = text(form, "reason");
  if (!role) return fieldError("role", "roles.choose");
  if (reason.length < 3) return fieldError("reason", "reasonRequired");
  let expires: string | null = null;
  if (grant && text(form, "ends")) {
    // Access lasts through the chosen day, India time.
    const day = dateParam(text(form, "ends"));
    if (!day || day < todayInIndia()) return fieldError("ends", "roles.endsInvalid");
    expires = indiaInputToIso(`${day}T23:59`);
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_role", { p_user: text(form, "id"), p_role: role, p_grant: grant, p_reason: reason, p_expires_at: expires ?? undefined });
  return finish("admin_set_role", error, grant ? "roles.granted" : "roles.removed");
}

export async function saveSportAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const name = text(form, "name");
  if (name.length < 2) return fieldError("name", "taxonomy.nameRequired");
  const id = text(form, "id");
  const extra = optionalText(form, "newCategory");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_save_sport", {
    p_name: name, p_categories: [...list(form, "categories"), ...(extra ? [extra] : [])], p_is_active: form.has("active"), p_id: isUuid(id) ? id : undefined,
  });
  if (!error) updateTag(SPORTS_TAG);
  return finish("admin_save_sport", error, "taxonomy.sportSaved");
}

export async function saveDisciplineAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const name = text(form, "name");
  if (!name) return fieldError("name", "taxonomy.nameRequired");
  const id = text(form, "id");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_save_discipline", { p_sport_id: text(form, "sportId"), p_name: name, p_is_active: form.has("active"), p_id: isUuid(id) ? id : undefined });
  if (!error) updateTag(SPORTS_TAG);
  return finish("admin_save_discipline", error, "taxonomy.disciplineSaved");
}

export async function startSupportSessionAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const reason = text(form, "reason");
  if (reason.length < 10) return fieldError("reason", "support.reasonLength");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_support_session", { p_member: text(form, "id"), p_reason: reason, p_minutes: Number.parseInt(text(form, "minutes"), 10) });
  return finish("start_support_session", error, "support.started", `/admin/support/${data}`);
}

export async function endSupportSessionAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("end_support_session", { p_session_id: text(form, "id") });
  return finish("end_support_session", error, "support.session.ended");
}

export async function resolveAccountRequestAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const status = text(form, "status");
  const note = text(form, "note");
  if (status === "declined" && note.length < 3) return fieldError("note", "support.requests.noteRequired");
  const supabase = await createClient();
  const { error } = await supabase.rpc("resolve_account_request", { p_request_id: text(form, "id"), p_status: status, p_resolution: note });
  return finish("resolve_account_request", error, "support.requests.done");
}

export async function saveSettingAction(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  const kind = text(form, "kind");
  const reason = text(form, "reason");
  let value: string | number | Record<string, boolean>;
  if (kind === "flags") {
    const on = new Set(list(form, "on"));
    value = Object.fromEntries(list(form, "flag").map((flag) => [flag, on.has(flag)]));
  } else if (kind === "number") {
    value = Number(text(form, "value"));
    if (!Number.isInteger(value) || value < 1) return fieldError("value", "settings.invalid");
  } else {
    value = text(form, "value");
    if (!value) return fieldError("value", "settings.invalid");
  }
  if (reason.length < 3) return fieldError("reason", "reasonRequired");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_save_setting", { p_key: text(form, "key"), p_value: value, p_reason: reason });
  return finish("admin_save_setting", error, "settings.changed");
}
