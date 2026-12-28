"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getServerTranslations } from "@/i18n/server";
import { actionError, optionalText, text, type ActionResult } from "@/lib/actions/result";
import { todayInIndia } from "@/lib/format-date";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/supabase";
import { checkRecord, decodeRoster, MAX_ROSTER_BYTES, parseRoster, ROSTER_COLUMNS, type FileProblem, type RosterRecord, type RowProblem } from "./roster";

const ROOT = "/workspace/institution";

async function readRoster(form: FormData) {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false as const, error: "empty" as FileProblem };
  if (file.size > MAX_ROSTER_BYTES) return { ok: false as const, error: "size" as FileProblem };
  const bytes = await file.arrayBuffer();
  const content = decodeRoster(bytes);
  if (content === null) return { ok: false as const, error: "encoding" as FileProblem };
  const parsed = parseRoster(content, todayInIndia());
  if (!parsed.ok) return parsed;
  return { ...parsed, fileName: file.name, hash: createHash("sha256").update(Buffer.from(bytes)).digest("hex") };
}

export type RosterCheck = { ok: true; existingRows: number[]; importedBefore: string | null } | { ok: false; message: string };

/** The part of the preview only the server can answer: who is already on the roster. */
export async function checkRosterAction(form: FormData): Promise<RosterCheck> {
  const [supabase, { t }] = await Promise.all([createClient(), getServerTranslations()]);
  const roster = await readRoster(form);
  if (!roster.ok) return { ok: false, message: t(`institutionModule.fileProblems.${roster.error}`, { columns: "columns" in roster ? (roster.columns ?? []).join(", ") : "" }) };
  const org = text(form, "orgId");
  const rows = roster.rows.map(({ row, record }) => ({ row, full_name: record.full_name, date_of_birth: record.date_of_birth, roll_number: record.roll_number }));
  const [duplicates, earlier] = await Promise.all([
    supabase.rpc("find_roster_duplicates", { p_org: org, p_cohort: text(form, "cohortId"), p_rows: rows }),
    supabase.from("member_imports").select("created_at").eq("org_id", org).eq("file_sha256", roster.hash).eq("status", "imported").order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (duplicates.error) return { ok: false, message: actionError("find_roster_duplicates", duplicates.error).message ?? "" };
  if (earlier.error) console.error("earlier import lookup failed:", earlier.error);
  return { ok: true, existingRows: duplicates.data ?? [], importedBefore: earlier.data?.created_at ?? null };
}

export async function importRosterAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await Promise.all([createClient(), getServerTranslations()]);
  const roster = await readRoster(form);
  if (!roster.ok) return { ok: false, message: t(`institutionModule.fileProblems.${roster.error}`, { columns: "columns" in roster ? (roster.columns ?? []).join(", ") : "" }) };
  const good = roster.rows.filter((row) => row.problems.length === 0);
  if (good.length === 0) return { ok: false, message: t("institutionModule.import.nothing") };
  const { data, error } = await supabase.rpc("import_roster", {
    p_org: text(form, "orgId"), p_cohort: text(form, "cohortId"), p_file_name: roster.fileName, p_file_sha256: roster.hash, p_total: roster.rows.length,
    p_rows: good.map(({ row, record }) => ({ row, ...record })),
    p_issues: roster.rows.filter((row) => row.problems.length > 0).map(({ row, problems }) => ({ row, codes: problems })),
  });
  if (error) return actionError("import_roster", error);
  revalidatePath(ROOT, "layout");
  const { imported } = data as { imported: number };
  return { ok: true, message: t(imported === 1 ? "institutionModule.import.doneOne" : "institutionModule.import.done", { count: imported }), redirectTo: `${ROOT}/${text(form, "orgSlug")}?cohort=${text(form, "cohortId")}` };
}

export async function rollbackImportAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await Promise.all([createClient(), getServerTranslations()]);
  const { data, error } = await supabase.rpc("rollback_import", { p_import: text(form, "id") });
  if (error) return actionError("rollback_import", error);
  revalidatePath(ROOT, "layout");
  return { ok: true, message: t("institutionModule.imports.undone", { count: data ?? 0 }) };
}

// Which field to point at for each problem found by checkRecord.
const PROBLEM_FIELD: Partial<Record<RowProblem, keyof RosterRecord>> = {
  name_invalid: "full_name", dob_missing: "date_of_birth", dob_invalid: "date_of_birth", gender_invalid: "gender", phone_invalid: "phone", email_invalid: "email",
  guardian_missing: "guardian_name", guardian_name_invalid: "guardian_name", guardian_phone_invalid: "guardian_phone", relationship_invalid: "guardian_relationship",
};

export async function saveMemberAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await Promise.all([createClient(), getServerTranslations()]);
  const id = optionalText(form, "id");
  const input = Object.fromEntries(ROSTER_COLUMNS.map(({ field }) => [field, text(form, field)])) as RosterRecord;
  const { record, problems } = checkRecord(input, todayInIndia());
  const fieldErrors: Record<string, string> = {};
  for (const problem of problems) {
    const field = PROBLEM_FIELD[problem];
    if (field) fieldErrors[field] = t(`institutionModule.problems.${problem}`);
  }
  if (!text(form, "cohortId")) fieldErrors.cohortId = t("institutionModule.import.chooseCohort");
  if (!id && !text(form, "assisted_reason")) fieldErrors.assisted_reason = t("institutionModule.form.reasonRequired");
  if (!id && !text(form, "agreement_method")) fieldErrors.agreement_method = t("institutionModule.form.agreementRequired");
  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  if (problems.includes("too_long")) return { ok: false, message: t("institutionModule.problems.too_long") };

  const { data, error } = await supabase.rpc("save_provisional_member", {
    // The generated type can't express that null means "create".
    p_cohort: text(form, "cohortId"), p_id: id as string,
    p_details: { ...record, assisted_reason: text(form, "assisted_reason"), agreement_method: text(form, "agreement_method") } as Json,
  });
  if (error) return actionError("save_provisional_member", error);
  revalidatePath(ROOT, "layout");
  return { ok: true, message: t(id ? "institutionModule.form.updated" : "institutionModule.form.created"), redirectTo: `${ROOT}/${text(form, "orgSlug")}/members/${data}` };
}

export async function removeMemberAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await Promise.all([createClient(), getServerTranslations()]);
  const { error } = await supabase.rpc("remove_provisional_member", { p_id: text(form, "id") });
  if (error) return actionError("remove_provisional_member", error);
  // No revalidatePath: it would re-render this page, whose record is now gone,
  // and unmount the form before it could redirect. The next page reads fresh.
  return { ok: true, message: t("institutionModule.member.removed"), redirectTo: `${ROOT}/${text(form, "orgSlug")}` };
}

export type ClaimCodeResult = (NonNullable<ActionResult> & { code?: string }) | null;

export async function createClaimCodeAction(_prev: ClaimCodeResult, form: FormData): Promise<ClaimCodeResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_claim_code", { p_id: text(form, "id") });
  if (error) return actionError("create_claim_code", error);
  return { ok: true, code: data };
}

export async function saveCohortAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await Promise.all([createClient(), getServerTranslations()]);
  const name = text(form, "name");
  if (!name || name.length > 80) return { ok: false, fieldErrors: { name: t("institutionModule.cohorts.nameRequired") } };
  const { error } = await supabase.rpc("save_cohort", { p_org: text(form, "orgId"), p_id: optionalText(form, "id") as string, p_name: name, p_season: optionalText(form, "season") ?? undefined });
  if (error) return actionError("save_cohort", error);
  revalidatePath(ROOT, "layout");
  return { ok: true, message: t("institutionModule.cohorts.saved") };
}

export async function archiveCohortAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await Promise.all([createClient(), getServerTranslations()]);
  const { error } = await supabase.rpc("set_cohort_archived", { p_cohort: text(form, "id"), p_archived: text(form, "archived") === "true" });
  if (error) return actionError("set_cohort_archived", error);
  revalidatePath(ROOT, "layout");
  return { ok: true, message: t("institutionModule.cohorts.done") };
}

export async function setCohortStaffAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await Promise.all([createClient(), getServerTranslations()]);
  const assigned = text(form, "assigned") === "true";
  const { error } = await supabase.rpc("set_cohort_staff", { p_cohort: text(form, "id"), p_user: text(form, "userId"), p_assigned: assigned });
  if (error) return actionError("set_cohort_staff", error);
  revalidatePath(ROOT, "layout");
  return { ok: true, message: t(assigned ? "institutionModule.cohorts.assigned" : "institutionModule.cohorts.removed") };
}

export async function claimRecordAction(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const [supabase, { t }] = await Promise.all([createClient(), getServerTranslations()]);
  const as = text(form, "as");
  const dateOfBirth = text(form, "dateOfBirth");
  if (as !== "member" && as !== "guardian") return { ok: false, message: t("institutionModule.claim.whoRequired") };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return { ok: false, fieldErrors: { dateOfBirth: t("institutionModule.claim.dateRequired") } };
  const { data, error } = await supabase.rpc("claim_provisional_record", {
    p_code: text(form, "code"), p_as: as, p_date_of_birth: dateOfBirth, p_relationship: optionalText(form, "relationship") ?? undefined,
  });
  if (error) return actionError("claim_provisional_record", error);
  const outcome = data as { ok: boolean; message?: string; field?: string; as?: string; link_id?: string | null; is_minor?: boolean };
  if (!outcome.ok) return outcome.field ? { ok: false, fieldErrors: { [outcome.field]: outcome.message ?? "" } } : { ok: false, message: outcome.message };
  // No revalidatePath: it would re-render this page, whose link is now used up,
  // and unmount the form before it could redirect. The next page reads fresh.
  if (outcome.as === "guardian") {
    return { ok: true, message: t(outcome.link_id ? "institutionModule.claim.doneGuardian" : "institutionModule.claim.doneGuardianWait"), redirectTo: outcome.link_id ? `/workspace/guardian/${outcome.link_id}` : "/workspace/guardian" };
  }
  return { ok: true, message: t(outcome.is_minor ? "institutionModule.claim.doneMinor" : "institutionModule.claim.doneMember"), redirectTo: outcome.is_minor ? "/workspace/guardian" : "/workspace/profile" };
}
