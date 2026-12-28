"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { actionError, list, optionalText, text, type ActionResult } from "@/lib/actions/result";
import { getServerTranslations } from "@/i18n/server";
import { ACHIEVEMENT_TYPES, CERTIFICATE_LEVELS, ISSUING_ORGANIZATIONS, MEDAL_TYPES } from "@/lib/athlete-options";
import { ensureSportfoId } from "@/lib/sportfo-id/client";
import { displayFilenameFromPath, sanitizeFilename } from "@/lib/storage/achievement-documents";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";
import { checkGoal, checkNeed, checkRecord, choice, DAYS, FORMATS, isRealDate, TIMES, type Errors } from "./validation";

const JOURNEY = "/workspace/journey";
const GOALS = "/workspace/goals";
const EXPIRED = { ok: false, message: "Your session has ended. Sign in again to continue." } as const;

async function session() {
  const [user, supabase, { t }] = await Promise.all([getAuthUser(), createClient(), getServerTranslations()]);
  const invalid = (errors: Errors): ActionResult =>
    ({ ok: false, fieldErrors: Object.fromEntries(Object.entries(errors).map(([field, code]) => [field, t(`profileModule.errors.${code}`)])) });
  return { user, supabase, t, invalid };
}
const raw = (form: FormData, ...keys: string[]) => Object.fromEntries(keys.map((key) => [key, text(form, key)]));
const hasErrors = (errors: Errors) => Object.keys(errors).length > 0;

export async function createSportfoIdAction(): Promise<ActionResult> {
  const { user, supabase, t } = await session();
  if (!user) return EXPIRED;
  const result = await ensureSportfoId(supabase);
  if (!result.ok) return actionError("ensureSportfoId", { message: result.error });
  revalidatePath("/workspace", "layout");
  return { ok: true, message: t("profileModule.profile.idReady") };
}

export async function setVisibilityAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { user, supabase, t } = await session();
  if (!user) return EXPIRED;
  const isPublic = text(form, "public") === "true";
  const { error } = await supabase.rpc("set_athlete_profile_visibility", { p_is_public: isPublic });
  if (error) return actionError("setVisibility", error);
  revalidatePath("/workspace", "layout");
  revalidatePath("/athlete/profile");
  revalidatePath("/athletes");
  return { ok: true, message: t(`profileModule.visibility.${isPublic ? "turnedOn" : "turnedOff"}`) };
}

// ---------------------------------------------------------------- journey
export async function saveRecordAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { user, supabase, t, invalid } = await session();
  if (!user) return EXPIRED;
  const { values, errors } = checkRecord(raw(form, "kind", "title", "organisation", "sport", "level", "result", "location", "startedOn", "endedOn", "details", "visibility"));
  if (hasErrors(errors)) return invalid(errors);
  const id = text(form, "id");
  if (id) {
    const { data, error } = await supabase.from("sporting_records").update(values).eq("id", id).eq("user_id", user.id).select("id").maybeSingle();
    if (error || !data) return actionError("saveRecord", error);
    revalidatePath(JOURNEY, "layout");
    return { ok: true, message: t("profileModule.saved") };
  }
  const { data, error } = await supabase.from("sporting_records").insert({ ...values, user_id: user.id }).select("id").single();
  if (error) return actionError("saveRecord", error);
  revalidatePath(JOURNEY, "layout");
  return { ok: true, message: t("profileModule.journey.added"), redirectTo: `${JOURNEY}/record/${data.id}` };
}

export async function saveAchievementAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { user, supabase, t, invalid } = await session();
  if (!user) return EXPIRED;
  const allowed = (options: Array<{ value: string }>, key: string) => choice(text(form, key), options.map((option) => option.value));
  const type = allowed(ACHIEVEMENT_TYPES, "type");
  const issuer = allowed(ISSUING_ORGANIZATIONS, "issuer");
  const title = text(form, "title");
  const date = optionalText(form, "date");
  const errors: Errors = {};
  if (title.length < 2 || title.length > 160) errors.title = "title";
  if (!type) errors.type = "choose";
  if (date && !isRealDate(date)) errors.date = "date";
  if (text(form, "description").length > 2000) errors.description = "tooLong";
  if (hasErrors(errors)) return invalid(errors);
  const values = {
    title, achievement_type: type, achievement_type_other: type === "other" ? optionalText(form, "typeOther") : null,
    certificate_level: allowed(CERTIFICATE_LEVELS, "level"), medal_type: type === "medal" ? allowed(MEDAL_TYPES, "medal") : null,
    issuing_organization: issuer, issuing_organization_other: issuer === "other" ? optionalText(form, "issuerOther") : null,
    achievement_date: date, description: optionalText(form, "description"),
  };
  const id = text(form, "id");
  if (id) {
    const { data, error } = await supabase.from("athlete_achievements").update(values).eq("id", id).select("id").maybeSingle();
    if (error || !data) return actionError("saveAchievement", error);
    revalidatePath(JOURNEY, "layout");
    revalidatePath("/athlete/profile");
    return { ok: true, message: t("profileModule.saved") };
  }
  const { data: profile } = await supabase.from("athlete_profiles").select("id").eq("user_id", user.id).maybeSingle();
  if (!profile) return { ok: false, message: t("profileModule.journey.athleteOnly") };
  const { data, error } = await supabase.from("athlete_achievements").insert({ ...values, athlete_profile_id: profile.id }).select("id").single();
  if (error) return actionError("saveAchievement", error);
  revalidatePath(JOURNEY, "layout");
  revalidatePath("/athlete/profile");
  return { ok: true, message: t("profileModule.journey.added"), redirectTo: `${JOURNEY}/achievement/${data.id}` };
}

export async function deleteEntryAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { user, supabase } = await session();
  if (!user) return EXPIRED;
  const id = text(form, "id");
  if (text(form, "type") === "achievement") {
    const { data, error } = await supabase.from("athlete_achievements").delete().eq("id", id).select("document_path").maybeSingle();
    if (error || !data) return actionError("deleteAchievement", error);
    if (data.document_path) {
      const removed = await supabase.storage.from("athlete-achievements").remove([data.document_path]);
      if (removed.error) console.error("deleteAchievement: certificate left in storage:", removed.error);
    }
    revalidatePath("/athlete/profile");
  } else {
    const { data, error } = await supabase.from("sporting_records").delete().eq("id", id).eq("user_id", user.id).select("id").maybeSingle();
    if (error || !data) return actionError("deleteRecord", error);
  }
  revalidatePath(JOURNEY, "layout");
  // Redirect here, not in the browser: revalidating re-renders the deleted
  // page as "not found" and unmounts the form before it could navigate.
  redirect(JOURNEY);
}

type Supabase = Awaited<ReturnType<typeof createClient>>;
// Certificates uploaded during registration live in a bucket reviewers
// can't open, so attaching one copies it into the member's own vault.
async function copyCertificateToVault(supabase: Supabase, userId: string, achievementId: string): Promise<string | null> {
  const { data: achievement } = await supabase.from("athlete_achievements").select("title, document_path").eq("id", achievementId).maybeSingle();
  if (!achievement?.document_path) return null;
  const file = await supabase.storage.from("athlete-achievements").download(achievement.document_path);
  if (file.error) {
    console.error("copyCertificateToVault download failed:", file.error);
    return null;
  }
  const path = `${userId}/${crypto.randomUUID()}-${sanitizeFilename(displayFilenameFromPath(achievement.document_path))}`;
  const upload = await supabase.storage.from("member-documents").upload(path, file.data, { contentType: file.data.type });
  if (upload.error) {
    console.error("copyCertificateToVault upload failed:", upload.error);
    return null;
  }
  const { data, error } = await supabase.from("member_documents").insert({
    user_id: userId, title: (achievement.title || "Certificate").slice(0, 160), category: "certificate", path, mime_type: file.data.type, size_bytes: file.data.size,
  }).select("id").single();
  if (error) {
    console.error("copyCertificateToVault insert failed:", error);
    await supabase.storage.from("member-documents").remove([path]);
    return null;
  }
  return data.id;
}

export async function requestVerificationAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { user, supabase, t, invalid } = await session();
  if (!user) return EXPIRED;
  const subjectId = text(form, "id");
  const isAchievement = text(form, "type") === "achievement";
  const documents = list(form, "documents");
  if (isAchievement && text(form, "certificate") === "yes") {
    const copied = await copyCertificateToVault(supabase, user.id, subjectId);
    if (!copied) return actionError("copyCertificateToVault", null);
    documents.push(copied);
  }
  if (documents.length === 0) return invalid({ documents: "documents" });
  const { error } = await supabase.rpc("request_record_verification", {
    p_subject_type: isAchievement ? "achievement" : "sporting_record", p_subject_id: subjectId, p_document_ids: documents,
    p_statement: optionalText(form, "statement") ?? undefined,
  });
  if (error) return actionError("requestVerification", error);
  revalidatePath("/workspace", "layout");
  return { ok: true, message: t("profileModule.verify.sent") };
}

// ---------------------------------------------------------- goals and needs
export async function saveGoalAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { user, supabase, t, invalid } = await session();
  if (!user) return EXPIRED;
  const { values, errors } = checkGoal(raw(form, "title", "category", "details", "targetDate", "progress", "status"));
  if (hasErrors(errors)) return invalid(errors);
  const id = text(form, "id");
  const { data, error } = id
    ? await supabase.from("goals").update(values).eq("id", id).eq("user_id", user.id).select("id").maybeSingle()
    : await supabase.from("goals").insert({ ...values, user_id: user.id }).select("id").single();
  if (error || !data) return actionError("saveGoal", error);
  revalidatePath(GOALS);
  revalidatePath("/workspace/calendar");
  return { ok: true, message: t("profileModule.saved") };
}

export async function completeGoalAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { user, supabase, t } = await session();
  if (!user) return EXPIRED;
  const { data, error } = await supabase.from("goals").update({ status: "completed" }).eq("id", text(form, "id")).eq("user_id", user.id).select("id").maybeSingle();
  if (error || !data) return actionError("completeGoal", error);
  revalidatePath(GOALS);
  revalidatePath("/workspace/calendar");
  return { ok: true, message: t("profileModule.goals.completed") };
}

export async function saveNeedAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { user, supabase, t, invalid } = await session();
  if (!user) return EXPIRED;
  const { values, errors } = checkNeed(raw(form, "title", "category", "details", "amount", "visibility", "status"));
  if (hasErrors(errors)) return invalid(errors);
  const id = text(form, "id");
  const { data, error } = id
    ? await supabase.from("support_needs").update(values).eq("id", id).eq("user_id", user.id).select("id").maybeSingle()
    : await supabase.from("support_needs").insert({ ...values, user_id: user.id }).select("id").single();
  if (error || !data) return actionError("saveNeed", error);
  revalidatePath(GOALS);
  return { ok: true, message: t("profileModule.saved") };
}

export async function markNeedMetAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { user, supabase, t } = await session();
  if (!user) return EXPIRED;
  const { data, error } = await supabase.from("support_needs").update({ status: "met" }).eq("id", text(form, "id")).eq("user_id", user.id).select("id").maybeSingle();
  if (error || !data) return actionError("markNeedMet", error);
  revalidatePath(GOALS);
  return { ok: true, message: t("profileModule.saved") };
}

export async function deletePlanItemAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { user, supabase, t } = await session();
  if (!user) return EXPIRED;
  const table = text(form, "type") === "need" ? "support_needs" : "goals";
  const { data, error } = await supabase.from(table).delete().eq("id", text(form, "id")).eq("user_id", user.id).select("id").maybeSingle();
  if (error || !data) return actionError("deletePlanItem", error);
  revalidatePath(GOALS);
  revalidatePath("/workspace/calendar");
  return { ok: true, message: t("profileModule.deleted") };
}

export async function saveTrainingAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const { user, supabase, t, invalid } = await session();
  if (!user) return EXPIRED;
  const travel = optionalText(form, "travel");
  const errors: Errors = {};
  if (travel && !(/^\d{1,4}$/.test(travel) && Number(travel) <= 1000)) errors.travel = "travel";
  for (const field of ["equipment", "requirements"]) if (text(form, field).length > 1000) errors[field] = "length";
  if (hasErrors(errors)) return invalid(errors);
  const { error } = await supabase.from("training_preferences").upsert({
    user_id: user.id, days: DAYS.filter((day) => list(form, "days").includes(day)), time_of_day: choice(text(form, "time"), TIMES),
    format: choice(text(form, "format"), FORMATS), max_travel_km: travel ? Number(travel) : null,
    equipment_owned: optionalText(form, "equipment"), requirements: optionalText(form, "requirements"),
  });
  if (error) return actionError("saveTraining", error);
  revalidatePath(GOALS);
  return { ok: true, message: t("profileModule.saved") };
}
