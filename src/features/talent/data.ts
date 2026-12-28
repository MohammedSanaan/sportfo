import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { COMPETITION_LEVELS, CERTIFICATE_LEVELS, SKILL_LEVELS } from "@/lib/athlete-options";
import type { Access } from "@/lib/access/get-access";
import { organisationsWithRole } from "@/lib/access/get-access";
import { readCriteria, readRatings, type RubricCriterion, type Ratings, type TrendAssessment } from "./rubric";

type Client = SupabaseClient<Database>;

export interface AssessmentCard {
  id: string; assessed_on: string; rubric: string; version: number; criteria: RubricCriterion[]; ratings: Ratings;
  context: string; conditions: string; observations: string; evidence: string; limitations: string; recommendation: string | null;
  assessor_id: string | null; organisation: string | null; is_amendment: boolean; conflict_declared: boolean;
}
export interface TalentProfile {
  athlete_user_id: string; is_minor: boolean; sport: string | null; discipline: string | null; position: string | null; secondary_sports: string[] | null;
  competition_level: string | null; skill_level: string | null; state: string | null; city: string | null; age_band: string | null; bio: string | null;
  availability: string[]; available_from: string | null; note: string | null; updated_at: string;
  shows_results: boolean; shows_assessments: boolean; shows_videos: boolean;
  results: { id: string; title: string | null; date: string | null; level: string | null; medal: string | null; issuer: string | null; verified: boolean }[];
  assessments: AssessmentCard[];
  videos: { id: string; title: string; sport: string; recorded_on: string | null }[];
}

const labelOf = (options: { value: string; label: string }[]) => (value: string | null | undefined) => options.find((option) => option.value === value)?.label ?? value ?? "";
export const competitionLevel = labelOf(COMPETITION_LEVELS);
export const certificateLevel = labelOf(CERTIFICATE_LEVELS);
export const skillLevel = labelOf(SKILL_LEVELS);

/** Organisations this person may scout for. The database checks this again. */
export const scoutingOrganisations = (access: Access) =>
  organisationsWithRole(access, ["owner", "admin", "recruiter"]).filter((org) => org.verification_status === "verified");

/** Submitted assessments about one person, as far as the viewer may see them. */
export async function loadTrendAssessments(supabase: Client, athleteId: string, entryId?: string): Promise<TrendAssessment[]> {
  let query = supabase.from("talent_assessments")
    .select("id, amends_id, assessed_on, context, conditions, ratings, rubric_version_id, talent_rubric_versions(version, criteria, talent_rubrics(name))")
    .eq("athlete_user_id", athleteId).eq("status", "submitted").order("assessed_on").limit(200);
  if (entryId) query = query.eq("entry_id", entryId);
  const { data, error } = await query;
  if (error) console.error("load trends failed:", error);
  return (data ?? []).map((row) => ({
    id: row.id, amendsId: row.amends_id, versionId: row.rubric_version_id, rubricName: row.talent_rubric_versions?.talent_rubrics?.name ?? "",
    version: row.talent_rubric_versions?.version ?? 1, criteria: readCriteria(row.talent_rubric_versions?.criteria), ratings: readRatings(row.ratings),
    assessedOn: row.assessed_on ?? "", context: row.context ?? "", conditions: row.conditions ?? "",
  }));
}

/** The signed-in athlete (if they are one) followed by their verified children. */
export async function loadTalentPeople(supabase: Client, userId: string, access: Access): Promise<string[]> {
  const { data, error } = await supabase.from("guardian_links").select("child_user_id").eq("guardian_user_id", userId).eq("status", "verified");
  if (error) console.error("load children failed:", error);
  return [...(access.registrations.includes("athlete") ? [userId] : []), ...(data ?? []).map((row) => row.child_user_id)];
}
