"use server";

import { revalidatePath } from "next/cache";
import { getServerTranslations } from "@/i18n/server";
import { actionError, list, optionalText, text, type ActionResult } from "@/lib/actions/result";
import { todayInIndia } from "@/lib/format-date";
import { INDIA_STATES_AND_UTS } from "@/lib/locations/india-states";
import { getSports } from "@/lib/sports/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { managePath, type PostingAction, type PostingKind } from "./posting";
import { parsePosting } from "./validate";

const STATES = INDIA_STATES_AND_UTS.map((option) => option.value);
const ACTIONS: PostingAction[] = ["submit", "recall", "pause", "resume", "close", "archive"];
const readKind = (form: FormData): PostingKind => (text(form, "kind") === "job" ? "job" : "opportunity");

function refresh(kind: PostingKind, orgSlug: string) {
  revalidatePath(managePath(orgSlug, kind), "layout");
  revalidatePath(kind === "job" ? "/jobs" : "/opportunities", "layout");
}

export async function savePostingAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const kind = readKind(form);
  const id = optionalText(form, "id");
  const orgSlug = text(form, "orgSlug");
  const isLive = text(form, "live") === "1";
  const submitting = text(form, "intent") === "submit";
  const { known } = await getSports();
  const { data, errors } = parsePosting(form, { kind, complete: isLive || submitting, today: todayInIndia(), sports: known, states: STATES });
  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      message: t("opportunitiesModule.errors.check"),
      fieldErrors: Object.fromEntries(Object.entries(errors).map(([field, error]) => [field, t(`opportunitiesModule.errors.${error.key}`, error.vars)])),
    };
  }

  const supabase = await createClient();
  const { data: saved, error } = await supabase.rpc("save_posting", { p_org: text(form, "orgId"), p_kind: kind, p_data: data, ...(id ? { p_id: id } : {}) });
  if (error) return actionError("save_posting", error);
  const { id: savedId, status } = saved as { id: string; status: string };
  const redirectTo = managePath(orgSlug, kind, savedId);

  let message = t(isLive ? (status === "in_review" ? "opportunitiesModule.form.updatedReview" : "opportunitiesModule.form.updated") : "opportunitiesModule.form.saved");
  if (submitting) {
    const { error: submitError } = await supabase.rpc("change_posting_status", { p_id: savedId, p_action: "submit" });
    // The draft is safe either way, so leave the form rather than risk a second copy.
    message = submitError
      ? t("opportunitiesModule.form.savedNotSubmitted", { reason: actionError("change_posting_status", submitError).message ?? "" })
      : t("opportunitiesModule.form.submitted");
  }
  refresh(kind, orgSlug);
  return { ok: true, message, redirectTo };
}

export async function changePostingStatusAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const action = ACTIONS.find((value) => value === text(form, "action"));
  if (!action) return { ok: false, message: t("opportunitiesModule.errors.check") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("change_posting_status", { p_id: text(form, "id"), p_action: action });
  if (error) return actionError("change_posting_status", error);
  refresh(readKind(form), text(form, "orgSlug"));
  return { ok: true, message: t(`opportunitiesModule.manage.done.${action}`) };
}

export async function duplicatePostingAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const kind = readKind(form);
  const orgSlug = text(form, "orgSlug");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("duplicate_posting", { p_id: text(form, "id") });
  if (error) return actionError("duplicate_posting", error);
  refresh(kind, orgSlug);
  return { ok: true, message: t("opportunitiesModule.manage.done.duplicate"), redirectTo: managePath(orgSlug, kind, data, "edit") };
}

export async function savePostingForLaterAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const saved = text(form, "saved") === "1";
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_posting_for_later", { p_id: text(form, "id"), p_saved: saved });
  if (error) return actionError("save_posting_for_later", error);
  revalidatePath("/workspace/applications");
  revalidatePath("/opportunities", "layout");
  revalidatePath("/jobs", "layout");
  return { ok: true, message: t(saved ? "opportunitiesModule.detail.savedToast" : "opportunitiesModule.detail.unsavedToast") };
}

export async function saveAlertsAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { t } = await getServerTranslations();
  const user = await getAuthUser();
  if (!user) return { ok: false, message: t("workspace.signInToContinue") };
  const { known } = await getSports();
  const sports = list(form, "sports").filter((sport) => known.includes(sport));
  if (sports.length > 10) return { ok: false, fieldErrors: { sports: t("opportunitiesModule.alerts.tooMany") } };
  const state = STATES.find((value) => value === text(form, "state")) ?? null;
  const opportunities = form.has("opportunities");
  const jobs = form.has("jobs");
  const supabase = await createClient();
  const { error } = await supabase.from("posting_alerts").upsert({ user_id: user.id, opportunities, jobs, sports, state });
  if (error) return actionError("posting_alerts upsert", error);
  revalidatePath("/opportunities");
  revalidatePath("/jobs");
  return { ok: true, message: t(opportunities || jobs ? "opportunitiesModule.alerts.saved" : "opportunitiesModule.alerts.off") };
}

/** Fire-and-forget reach counter; a failure must never disturb the page. */
export async function recordPostingViewAction(id: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_posting_view", { p_id: id });
  if (error) console.error("record_posting_view failed:", error);
}
