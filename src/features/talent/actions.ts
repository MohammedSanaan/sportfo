"use server";

import { revalidatePath } from "next/cache";
import type { PostgrestError } from "@supabase/supabase-js";
import { actionError, list, optionalText, text, type ActionResult } from "@/lib/actions/result";
import { indiaInputToIso, todayInIndia } from "@/lib/format-date";
import { getSports } from "@/lib/sports/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { AVAILABILITY, oneOf } from "./constants";
import { readCriteria, type Ratings } from "./rubric";
import { getTalentStrings } from "./strings-server";
import { parseTimestamp, parseVideoUrl } from "./video-url";

// The generated types mark every argument without a SQL default as
// non-null, but these functions accept null for optional values.
const orNull = (value: string | null) => value as string;
const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const knownSports = async () => (await getSports()).known;

type Errors = Record<string, string>;
const invalid = (fieldErrors: Errors): ActionResult => ({ ok: false, fieldErrors });

async function finish(context: string, call: PromiseLike<{ error: PostgrestError | null }>, message: string, redirectTo?: string): Promise<ActionResult> {
  const { error } = await call;
  if (error) return actionError(context, error);
  revalidatePath("/workspace", "layout");
  return { ok: true, message, redirectTo };
}

export async function applyForAccessAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const known = await knownSports();
  const [sports, evidence] = [list(form, "sports").filter((sport) => known.includes(sport)), list(form, "evidence")];
  const errors: Errors = {};
  if (!sports.length || sports.length > 10) errors.sports = m("access.errors.sports");
  if (text(form, "credentials").length < 20) errors.credentials = m("access.errors.detail");
  if (text(form, "experience").length < 20) errors.experience = m("access.errors.detail");
  if (!evidence.length || evidence.length > 5) errors.evidence = m("access.errors.evidence");
  if (Object.keys(errors).length) return invalid(errors);
  const supabase = await createClient();
  return finish("submit_talent_access", supabase.rpc("submit_talent_access", {
    p_role: text(form, "role"), p_sports: sports, p_organisation: text(form, "organisation"),
    p_credentials: text(form, "credentials"), p_experience: text(form, "experience"), p_evidence: evidence,
  }), m("access.sent"));
}

export async function saveDiscoveryAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const from = text(form, "availableFrom");
  if (from && !isDate(from)) return invalid({ availableFrom: m("errors.date") });
  const discoverable = form.get("discoverable") === "on";
  const supabase = await createClient();
  return finish("save_talent_discovery", supabase.rpc("save_talent_discovery", {
    p_user: text(form, "userId"), p_discoverable: discoverable,
    p_availability: list(form, "availability").filter((value) => oneOf(AVAILABILITY, value)),
    p_available_from: orNull(from || null), p_note: text(form, "note"),
    p_show_results: form.get("showResults") === "on", p_show_assessments: form.get("showAssessments") === "on", p_show_videos: form.get("showVideos") === "on",
  }), discoverable ? m("me.savedOn") : m("me.savedOff"));
}

export async function addToPipelineAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("add_to_talent_pipeline", {
    p_athlete: text(form, "athleteId"), p_purpose: text(form, "purpose"),
    p_org: optionalText(form, "orgId") ?? undefined, p_note: optionalText(form, "note") ?? undefined,
  });
  if (error) return actionError("add_to_talent_pipeline", error);
  revalidatePath("/workspace", "layout");
  const slug = text(form, "orgSlug");
  return { ok: true, message: m("pipeline.added"), redirectTo: slug ? `/workspace/organisations/${encodeURIComponent(slug)}/talent/${data}` : `/workspace/talent/pipeline/${data}` };
}

export async function moveEntryAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  // One menu carries stages and outcomes: "reviewed" or "outcome:selected".
  const [stage, outcome] = text(form, "stage").split(":");
  if (!stage) return invalid({ stage: m("pipeline.chooseStage") });
  const supabase = await createClient();
  return finish("move_talent_entry", supabase.rpc("move_talent_entry", {
    p_entry: text(form, "entryId"), p_stage: stage, p_outcome: outcome || undefined, p_note: optionalText(form, "note") ?? undefined,
  }), m("pipeline.moved"));
}

export async function addNoteAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const supabase = await createClient();
  return finish("add_talent_note", supabase.rpc("add_talent_note", { p_entry: text(form, "entryId"), p_note: text(form, "note") }), m("pipeline.noteAdded"));
}

export async function inviteAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const errors: Errors = {};
  const respondBy = text(form, "respondBy");
  const trialAt = text(form, "trialAt");
  const trialIso = trialAt ? indiaInputToIso(trialAt) : null;
  if (text(form, "message").length < 10) errors.message = m("invite.errors.message");
  if (!isDate(respondBy) || respondBy < todayInIndia()) errors.respondBy = m("errors.futureDate");
  if (trialAt && (!trialIso || Date.parse(trialIso) <= Date.now())) errors.trialAt = m("errors.futureDate");
  if (trialAt && !text(form, "location")) errors.location = m("invite.errors.location");
  if (Object.keys(errors).length) return invalid(errors);
  const supabase = await createClient();
  return finish("invite_talent", supabase.rpc("invite_talent", {
    p_entry: text(form, "entryId"), p_message: text(form, "message"), p_respond_by: respondBy,
    p_trial_at: trialIso ?? undefined, p_location: optionalText(form, "location") ?? undefined,
  }), m("invite.sent"));
}

export async function cancelInvitationAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const supabase = await createClient();
  return finish("cancel_talent_invitation", supabase.rpc("cancel_talent_invitation", { p_invitation: text(form, "invitationId"), p_reason: text(form, "reason") }), m("invite.cancelled"));
}

export async function respondInvitationAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const decision = text(form, "decision");
  if (decision !== "accept" && decision !== "decline") return { ok: false, message: m("errors.choose") };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("respond_talent_invitation", {
    p_invitation: text(form, "invitationId"), p_accept: decision === "accept", p_note: optionalText(form, "note") ?? undefined,
  });
  if (error) return actionError("respond_talent_invitation", error);
  revalidatePath("/workspace", "layout");
  return { ok: true, message: m(data === "accepted" ? "invite.acceptedToast" : data === "declined" ? "invite.declinedToast" : "invite.partToast") };
}

export async function saveRubricAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const rubricId = optionalText(form, "rubricId");
  const errors: Errors = {};
  if (text(form, "name").length < 3) errors.name = m("rubric.errors.name");
  if (!rubricId && !(await knownSports()).includes(text(form, "sport"))) errors.sport = m("rubric.errors.sport");
  if (Object.keys(errors).length) return invalid(errors);
  let criteria: unknown;
  try { criteria = JSON.parse(text(form, "criteria")); } catch { return { ok: false, message: m("rubric.errors.criteria") }; }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_talent_rubric", {
    p_rubric: orNull(rubricId), p_org: orNull(optionalText(form, "orgId")), p_name: text(form, "name"),
    p_sport: text(form, "sport"), p_description: text(form, "description"), p_criteria: JSON.parse(JSON.stringify(criteria)),
  });
  if (error) return actionError("save_talent_rubric", error);
  revalidatePath("/workspace", "layout");
  // Built from the caller's own base path, never from an absolute URL.
  const slug = text(form, "orgSlug");
  const base = slug ? `/workspace/organisations/${encodeURIComponent(slug)}/talent/rubrics` : "/workspace/talent/rubrics";
  return { ok: true, message: m("rubric.saved"), redirectTo: `${base}/${data}` };
}

export async function archiveRubricAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const archive = text(form, "archive") === "true";
  const supabase = await createClient();
  return finish("set_talent_rubric_archived", supabase.rpc("set_talent_rubric_archived", { p_rubric: text(form, "rubricId"), p_archived: archive }), m(archive ? "rubric.archived" : "rubric.restored"));
}

export async function assignAssessmentAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const errors: Errors = {};
  const due = text(form, "dueOn");
  if (!text(form, "rubricId")) errors.rubricId = m("assess.errors.rubric");
  if (!text(form, "assessorId") && !text(form, "sportfoId")) errors.sportfoId = m("assess.errors.assessor");
  if (due && (!isDate(due) || due < todayInIndia())) errors.dueOn = m("errors.futureDate");
  if (Object.keys(errors).length) return invalid(errors);
  const supabase = await createClient();
  return finish("assign_talent_assessment", supabase.rpc("assign_talent_assessment", {
    p_entry: text(form, "entryId"), p_rubric: text(form, "rubricId"), p_assessor: optionalText(form, "assessorId") ?? undefined,
    p_sportfo_id: optionalText(form, "sportfoId") ?? undefined, p_due_on: due || undefined,
  }), m("assess.assigned"));
}

export async function cancelAssessmentAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const supabase = await createClient();
  return finish("cancel_talent_assessment", supabase.rpc("cancel_talent_assessment", { p_assessment: text(form, "assessmentId") }), m("assess.cancelledToast"));
}

export async function declareConflictAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const answer = text(form, "conflict");
  if (answer !== "yes" && answer !== "no") return { ok: false, message: m("conflict.errors.choose") };
  if (answer === "yes" && text(form, "details").length < 10) return invalid({ details: m("conflict.errors.details") });
  const supabase = await createClient();
  return finish("declare_talent_conflict", supabase.rpc("declare_talent_conflict", {
    p_assessment: text(form, "assessmentId"), p_has_conflict: answer === "yes", p_details: optionalText(form, "details") ?? undefined,
  }), m(answer === "yes" ? "conflict.declaredToast" : "conflict.noneToast"));
}

export async function resolveConflictAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const reassign = text(form, "decision") === "reassign";
  if (text(form, "note").length < 5) return invalid({ note: m("conflict.errors.note") });
  if (reassign && !text(form, "sportfoId")) return invalid({ sportfoId: m("assess.errors.assessor") });
  const supabase = await createClient();
  return finish("resolve_talent_conflict", supabase.rpc("resolve_talent_conflict", {
    p_assessment: text(form, "assessmentId"), p_acknowledge: !reassign, p_note: text(form, "note"),
    p_sportfo_id: reassign ? text(form, "sportfoId") : undefined,
  }), m(reassign ? "conflict.reassignedToast" : "conflict.acknowledgedToast"));
}

export async function saveAssessmentAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const submit = text(form, "intent") === "submit";
  const assessedOn = text(form, "assessedOn");
  const supabase = await createClient();
  const id = text(form, "assessmentId");
  const { data, error } = await supabase.from("talent_assessments").select("talent_rubric_versions(criteria)").eq("id", id).maybeSingle();
  if (error || !data) return actionError("load assessment", error ?? { code: "P0002", message: m("assess.errors.missing") });

  const ratings: Ratings = {};
  for (const { key } of readCriteria(data.talent_rubric_versions?.criteria)) {
    const level = Number(text(form, `level_${key}`));
    ratings[key] = { level: Number.isInteger(level) && level > 0 ? level : null, note: text(form, `note_${key}`) };
  }
  const errors: Errors = {};
  if (assessedOn && (!isDate(assessedOn) || assessedOn > todayInIndia())) errors.assessedOn = m("assess.errors.pastDate");
  if (submit) {
    if (!assessedOn) errors.assessedOn = m("assess.errors.pastDate");
    if (text(form, "context").length < 3) errors.context = m("assess.errors.context");
    if (text(form, "conditions").length < 3) errors.conditions = m("assess.errors.conditions");
    if (text(form, "observations").length < 20) errors.observations = m("assess.errors.observations");
    if (text(form, "evidence").length < 5) errors.evidence = m("assess.errors.evidence");
    if (text(form, "limitations").length < 10) errors.limitations = m("assess.errors.limitations");
  }
  if (Object.keys(errors).length) return invalid(errors);
  return finish("save_talent_assessment", supabase.rpc("save_talent_assessment", {
    p_assessment: id, p_submit: submit, p_assessed_on: orNull(assessedOn || null), p_context: text(form, "context"), p_conditions: text(form, "conditions"),
    p_ratings: ratings, p_observations: text(form, "observations"), p_evidence: text(form, "evidence"),
    p_limitations: text(form, "limitations"), p_recommendation: text(form, "recommendation"),
  }), m(submit ? "assess.submittedToast" : "assess.draftToast"));
}

export async function amendAssessmentAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("amend_talent_assessment", { p_assessment: text(form, "assessmentId"), p_reason: text(form, "reason") });
  if (error) return actionError("amend_talent_assessment", error);
  revalidatePath("/workspace", "layout");
  return { ok: true, message: m("correction.started"), redirectTo: `/workspace/talent/assessments/${data}` };
}

export async function requestCorrectionAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  if (text(form, "reason").length < 10) return invalid({ reason: m("correction.errors.reason") });
  const supabase = await createClient();
  return finish("request_talent_correction", supabase.rpc("request_talent_correction", { p_assessment: text(form, "assessmentId"), p_reason: text(form, "reason") }), m("correction.requested"));
}

export async function resolveCorrectionAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const accept = text(form, "decision") === "accept";
  if (text(form, "response").length < 5) return invalid({ response: m("correction.errors.response") });
  const supabase = await createClient();
  return finish("resolve_talent_correction", supabase.rpc("resolve_talent_correction", { p_request: text(form, "requestId"), p_accept: accept, p_response: text(form, "response") }), m("correction.decided"));
}

export async function createPlanAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const reviewOn = text(form, "reviewOn");
  const errors: Errors = {};
  if (text(form, "title").length < 3) errors.title = m("plan.errors.title");
  if (!isDate(reviewOn) || reviewOn < todayInIndia()) errors.reviewOn = m("errors.futureDate");
  if (Object.keys(errors).length) return invalid(errors);
  const titles = form.getAll("milestoneTitle").map((value) => String(value).trim());
  const dates = form.getAll("milestoneDue").map(String);
  const milestones = titles.map((title, index) => ({ title, due_on: isDate(dates[index] ?? "") ? dates[index] : "" })).filter((item) => item.title);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_talent_plan", {
    p_entry: text(form, "entryId"), p_title: text(form, "title"), p_summary: text(form, "summary"), p_review_on: reviewOn, p_milestones: milestones,
  });
  if (error) return actionError("create_talent_plan", error);
  revalidatePath("/workspace", "layout");
  return { ok: true, message: m("plan.created"), redirectTo: `/workspace/talent/plans/${data}` };
}

export async function setPlanStatusAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const supabase = await createClient();
  return finish("set_talent_plan_status", supabase.rpc("set_talent_plan_status", { p_plan: text(form, "planId"), p_status: text(form, "status") }), m("plan.updated"));
}

export async function addMilestoneAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const due = text(form, "dueOn");
  if (text(form, "title").length < 3) return invalid({ title: m("plan.errors.milestone") });
  if (due && !isDate(due)) return invalid({ dueOn: m("errors.date") });
  const supabase = await createClient();
  return finish("add_talent_milestone", supabase.rpc("add_talent_milestone", {
    p_plan: text(form, "planId"), p_title: text(form, "title"), p_detail: text(form, "detail"), p_due_on: orNull(due || null),
  }), m("plan.milestoneAdded"));
}

export async function setMilestoneAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const supabase = await createClient();
  return finish("set_talent_milestone_status", supabase.rpc("set_talent_milestone_status", { p_milestone: text(form, "milestoneId"), p_status: text(form, "status") }), m("plan.milestoneUpdated"));
}

export async function reviewPlanAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const next = text(form, "nextReviewOn");
  const errors: Errors = {};
  if (text(form, "note").length < 5) errors.note = m("plan.errors.note");
  if (next && (!isDate(next) || next <= todayInIndia())) errors.nextReviewOn = m("errors.futureDate");
  if (Object.keys(errors).length) return invalid(errors);
  const supabase = await createClient();
  return finish("review_talent_plan", supabase.rpc("review_talent_plan", { p_plan: text(form, "planId"), p_note: text(form, "note"), p_next_review_on: orNull(next || null) }), m("plan.reviewed"));
}

export async function addVideoAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const user = await getAuthUser();
  const errors: Errors = {};
  const recorded = text(form, "recordedOn");
  if (text(form, "title").length < 3) errors.title = m("video.errors.title");
  if (!parseVideoUrl(text(form, "url"))) errors.url = m("video.errors.url");
  if (!(await knownSports()).includes(text(form, "sport"))) errors.sport = m("rubric.errors.sport");
  if (recorded && (!isDate(recorded) || recorded > todayInIndia())) errors.recordedOn = m("assess.errors.pastDate");
  if (Object.keys(errors).length) return invalid(errors);
  const supabase = await createClient();
  const { error } = await supabase.from("talent_videos").insert({
    user_id: user?.id ?? "", title: text(form, "title"), url: text(form, "url"), sport: text(form, "sport"), recorded_on: recorded || null,
  });
  if (error?.code === "42501") return { ok: false, message: m("video.errors.consent") };
  if (error) return actionError("add video", error);
  revalidatePath("/workspace", "layout");
  return { ok: true, message: m("video.added") };
}

export async function shareVideoAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const visibility = oneOf(["private", "selected", "scouts"] as const, text(form, "visibility"));
  if (!visibility) return { ok: false, message: m("errors.choose") };
  const videoId = text(form, "videoId");
  const chosen = visibility === "selected" ? list(form, "grantee") : [];
  if (visibility === "selected" && !chosen.length) return { ok: false, message: m("video.errors.grantee") };
  const supabase = await createClient();
  // Close first, then open: if a later step fails the video is less
  // visible than asked for, never more.
  const narrowed = await supabase.from("talent_videos").update({ visibility: "private" }).eq("id", videoId).select("id");
  if (narrowed.error || !narrowed.data.length) return actionError("narrow video", narrowed.error);
  const cleared = await supabase.from("talent_video_shares").delete().eq("video_id", videoId);
  if (cleared.error) return actionError("clear shares", cleared.error);
  if (chosen.length) {
    const { error } = await supabase.from("talent_video_shares").insert(chosen.map((value) => {
      const [kind, id] = value.split(":");
      return kind === "org" ? { video_id: videoId, grantee_org_id: id, grantee_user_id: null } : { video_id: videoId, grantee_org_id: null, grantee_user_id: id };
    }));
    if (error) return actionError("share video", error, m("video.errors.consent"));
  }
  if (visibility !== "private") {
    const { error } = await supabase.from("talent_videos").update({ visibility }).eq("id", videoId);
    if (error) return actionError("open video", error, m("video.errors.consent"));
  }
  revalidatePath("/workspace", "layout");
  return { ok: true, message: m("video.shared") };
}

export async function deleteVideoAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const supabase = await createClient();
  return finish("delete video", supabase.from("talent_videos").delete().eq("id", text(form, "videoId")), m("video.deleted"), "/workspace/talent/me/videos");
}

export async function addObservationAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const user = await getAuthUser();
  const at = parseTimestamp(text(form, "at"));
  const errors: Errors = {};
  if (at === null) errors.at = m("video.errors.at");
  if (text(form, "note").length < 3) errors.note = m("video.errors.note");
  if (at === null || errors.note) return invalid(errors);
  const supabase = await createClient();
  return finish("add observation", supabase.from("talent_video_observations").insert({
    video_id: text(form, "videoId"), author_id: user?.id ?? "", at_seconds: at, note: text(form, "note"),
  }), m("video.observed"));
}

export async function deleteObservationAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { m } = await getTalentStrings();
  const supabase = await createClient();
  return finish("delete observation", supabase.from("talent_video_observations").delete().eq("id", text(form, "observationId")), m("video.observationDeleted"));
}
