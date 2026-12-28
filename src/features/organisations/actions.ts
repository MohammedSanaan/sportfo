"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServerTranslations } from "@/i18n/server";
import { actionError, list, optionalText, text, type ActionResult } from "@/lib/actions/result";
import { deleteProfilePhotoObject } from "@/lib/storage/profile-photo";
import { createClient } from "@/lib/supabase/server";
import { normaliseWebsite, validateProfile, validateRepresentative, validateTeam, type FieldErrorKeys } from "./validation";

// Every action here is a thin wrapper: the RPC decides whether the caller
// may do it. Revalidating the layout refreshes the header, tabs and lists.
// Where that refresh removes the form itself (leaving, handing over, the
// first team), redirect() is used: a redirectTo would never be read.
const refresh = () => revalidatePath("/workspace/organisations", "layout");
const translator = async () => {
  const { t } = await getServerTranslations();
  return (key: string, vars?: Record<string, string | number>) => t(`organisationsModule.${key}`, vars);
};
type Translate = Awaited<ReturnType<typeof translator>>;

function invalid(errors: FieldErrorKeys, m: Translate): ActionResult {
  return Object.keys(errors).length === 0
    ? null
    : { ok: false, fieldErrors: Object.fromEntries(Object.entries(errors).map(([field, key]) => [field, m(`errors.${key}`)])) };
}

const profileFields = (form: FormData) => ({
  p_name: text(form, "name"),
  p_kind: text(form, "kind"),
  p_tagline: text(form, "tagline"),
  p_description: text(form, "description"),
  p_sports: list(form, "sports"),
  p_city: text(form, "city"),
  p_state: text(form, "state"),
  p_website: normaliseWebsite(text(form, "website")) ?? "",
});

const representativeFields = (form: FormData) => ({
  p_representative_name: text(form, "representativeName"),
  p_representative_role: text(form, "representativeRole"),
  p_contact_email: text(form, "contactEmail"),
  p_contact_phone: text(form, "contactPhone"),
  p_registration_number: text(form, "registrationNumber"),
  p_address: text(form, "address"),
});

export async function registerOrganisationAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const m = await translator();
  const get = (field: string) => text(form, field);
  const problem = invalid({ ...validateProfile(get), ...validateRepresentative(get) }, m);
  if (problem) return problem;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_organisation", { ...profileFields(form), ...representativeFields(form) }).single();
  if (error || !data) return actionError("create_organisation", error);

  const base = `/workspace/organisations/${data.slug}`;
  const evidence = list(form, "evidence");
  refresh();
  if (evidence.length === 0) return { ok: true, message: m("messages.created"), redirectTo: base };
  const { error: verifyError } = await supabase.rpc("submit_organisation_verification", {
    p_org: data.id,
    p_evidence: evidence,
    p_statement: optionalText(form, "statement") ?? undefined,
  });
  if (verifyError) {
    // The organisation exists, so send them on rather than let them register it twice.
    console.error("submit_organisation_verification failed:", verifyError);
    return { ok: true, message: m("messages.createdNotSubmitted"), redirectTo: `${base}/settings/verification` };
  }
  return { ok: true, message: m("messages.createdAndSubmitted"), redirectTo: base };
}

export async function updateProfileAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const m = await translator();
  const problem = invalid(validateProfile((field) => text(form, field)), m);
  if (problem) return problem;
  const supabase = await createClient();
  const { data: rereview, error } = await supabase.rpc("update_organisation", {
    p_org: text(form, "orgId"),
    ...profileFields(form),
    p_is_public: form.get("isPublic") === "on",
  });
  if (error) return actionError("update_organisation", error);
  refresh();
  return { ok: true, message: m(rereview ? "messages.savedRereview" : "messages.saved") };
}

export async function updatePrivateDetailsAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const m = await translator();
  const problem = invalid(validateRepresentative((field) => text(form, field)), m);
  if (problem) return problem;
  const supabase = await createClient();
  const { data: rereview, error } = await supabase.rpc("update_organisation_private", { p_org: text(form, "orgId"), ...representativeFields(form) });
  if (error) return actionError("update_organisation_private", error);
  refresh();
  return { ok: true, message: m(rereview ? "messages.savedRereview" : "messages.saved") };
}

/** `path` is a file the browser already uploaded to the caller's own folder, or null to remove the logo. */
export async function setLogoAction(orgId: string, path: string | null): Promise<ActionResult> {
  const m = await translator();
  const supabase = await createClient();
  const { data: before } = await supabase.from("organisations").select("logo_path").eq("id", orgId).maybeSingle();
  const { error } = await supabase.rpc("set_organisation_logo", { p_org: orgId, p_path: path as string });
  if (error) return actionError("set_organisation_logo", error);
  // Storage only lets people delete their own uploads, so a logo another
  // manager uploaded stays behind, unlinked.
  if (before?.logo_path) await deleteProfilePhotoObject(supabase, before.logo_path);
  refresh();
  return { ok: true, message: m(path ? "messages.logoSaved" : "messages.logoRemoved") };
}

export async function submitVerificationAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const m = await translator();
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_organisation_verification", {
    p_org: text(form, "orgId"),
    p_statement: optionalText(form, "statement") ?? undefined,
    p_evidence: list(form, "evidence"),
  });
  if (error) return actionError("submit_organisation_verification", error);
  refresh();
  return { ok: true, message: m("messages.verificationSent") };
}

export async function inviteMemberAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const m = await translator();
  const errors: FieldErrorKeys = {};
  if (!text(form, "sportfoId")) errors.sportfoId = "sportfoId";
  if (!text(form, "role")) errors.role = "role";
  const problem = invalid(errors, m);
  if (problem) return problem;
  const supabase = await createClient();
  const { error } = await supabase.rpc("invite_organisation_member", {
    p_org: text(form, "orgId"), p_sportfo_id: text(form, "sportfoId"), p_role: text(form, "role"), p_title: text(form, "title"),
  });
  if (error) return actionError("invite_organisation_member", error);
  refresh();
  return { ok: true, message: m("messages.invited") };
}

export async function respondInvitationAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const m = await translator();
  const accept = form.get("decision") === "accept";
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_organisation_invitation", { p_org: text(form, "orgId"), p_accept: accept });
  if (error) return actionError("respond_organisation_invitation", error);
  revalidatePath("/workspace", "layout");
  return { ok: true, message: m(accept ? "messages.joined" : "messages.declined") };
}

export async function changeMemberAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const m = await translator();
  const supabase = await createClient();
  const { error } = await supabase.rpc("change_organisation_member", {
    p_org: text(form, "orgId"), p_user: text(form, "userId"), p_role: text(form, "role"), p_title: text(form, "title"),
  });
  if (error) return actionError("change_organisation_member", error);
  refresh();
  return { ok: true, message: m("messages.memberSaved") };
}

export async function removeMemberAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const m = await translator();
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_organisation_member", { p_org: text(form, "orgId"), p_user: text(form, "userId") });
  if (error) return actionError("remove_organisation_member", error);
  revalidatePath("/workspace", "layout");
  if (form.get("leaving")) redirect("/workspace/organisations");
  return { ok: true, message: m("messages.memberRemoved") };
}

export async function transferOwnershipAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const m = await translator();
  const userId = text(form, "userId");
  if (!userId) return invalid({ userId: "newOwner" }, m);
  const supabase = await createClient();
  const { error } = await supabase.rpc("transfer_organisation_ownership", { p_org: text(form, "orgId"), p_user: userId });
  if (error) return actionError("transfer_organisation_ownership", error);
  revalidatePath("/workspace", "layout");
  redirect(`/workspace/organisations/${text(form, "orgSlug")}/members`);
}

export async function saveTeamAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const m = await translator();
  const problem = invalid(validateTeam((field) => text(form, field)), m);
  if (problem) return problem;
  const teamId = optionalText(form, "teamId");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_organisation_team", {
    p_org: text(form, "orgId"),
    p_team: teamId as string,
    p_name: text(form, "name"),
    p_sport: text(form, "sport"),
    p_age_group: text(form, "ageGroup"),
    p_description: text(form, "description"),
    p_is_public: form.get("isPublic") === "on",
  });
  if (error) return actionError("save_organisation_team", error);
  refresh();
  if (!teamId) redirect(`/workspace/organisations/${text(form, "orgSlug")}/teams/${data}`);
  return { ok: true, message: m("messages.teamSaved") };
}

export async function archiveTeamAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const m = await translator();
  const archived = form.get("archived") === "true";
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_organisation_team_archived", { p_team: text(form, "teamId"), p_archived: archived });
  if (error) return actionError("set_organisation_team_archived", error);
  refresh();
  return { ok: true, message: m(archived ? "messages.teamArchived" : "messages.teamRestored") };
}

export async function setCoachAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const m = await translator();
  const assigned = form.get("assigned") === "true";
  const userId = text(form, "userId");
  if (!userId) return invalid({ userId: "coach" }, m);
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_team_coach", { p_team: text(form, "teamId"), p_user: userId, p_assigned: assigned });
  if (error) return actionError("set_team_coach", error);
  refresh();
  return { ok: true, message: m(assigned ? "messages.coachAdded" : "messages.coachRemoved") };
}

export async function inviteAthleteAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const m = await translator();
  if (!text(form, "sportfoId")) return invalid({ sportfoId: "sportfoId" }, m);
  const supabase = await createClient();
  const { data: needsConsent, error } = await supabase.rpc("invite_team_athlete", {
    p_team: text(form, "teamId"), p_sportfo_id: text(form, "sportfoId"), p_position: text(form, "position"),
  });
  if (error) return actionError("invite_team_athlete", error);
  refresh();
  return { ok: true, message: m(needsConsent ? "messages.athleteInvitedConsent" : "messages.invited") };
}

export async function respondTeamAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const m = await translator();
  const accept = form.get("decision") === "accept";
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_team_invitation", { p_team: text(form, "teamId"), p_accept: accept });
  if (error) return actionError("respond_team_invitation", error);
  refresh();
  return { ok: true, message: m(accept ? "messages.teamJoined" : "messages.declined") };
}

export async function setTeamAthleteAction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const m = await translator();
  const status = text(form, "status");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_team_athlete", {
    p_team: text(form, "teamId"), p_user: text(form, "userId"), p_status: status, p_position: text(form, "position"),
  });
  if (error) return actionError("set_team_athlete", error);
  refresh();
  return { ok: true, message: m(status === "left" ? "messages.athleteRemoved" : "messages.memberSaved") };
}
