import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { todayInIndia } from "@/lib/format-date";
import type { Tables } from "@/types/supabase";
import { ageOn, type EligibilityProfile, type PostingKind } from "./posting";

export type Posting = Tables<"postings">;
export type PostingOrg = Pick<Tables<"organisations">, "id" | "slug" | "name" | "logo_path" | "website" | "verification_status">;

const WITH_ORG = "*, organisations(id, slug, name, logo_path, website, verification_status)";

/** One listing for its public page. Row policies decide who can see an unpublished one. */
export const getPosting = cache(async (kind: PostingKind, slug: string): Promise<(Posting & { organisations: PostingOrg | null }) | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("postings").select(WITH_ORG).eq("kind", kind).eq("slug", slug).maybeSingle();
  if (error) throw new Error(`Loading listing failed: ${error.message}`);
  return data;
});

/** The signed-in member's own facts for the eligibility check. */
export const getEligibilityProfile = cache(async (): Promise<EligibilityProfile | null> => {
  const user = await getAuthUser();
  if (!user) return null;
  const supabase = await createClient();
  const [{ data: profile }, { data: consents }] = await Promise.all([
    supabase.from("athlete_profiles").select("date_of_birth, gender, athlete_sports(primary_sport, secondary_sports)").eq("user_id", user.id).maybeSingle(),
    supabase.from("guardian_consents").select("id").eq("child_user_id", user.id).eq("purpose", "applications").eq("status", "granted").limit(1),
  ]);
  const age = ageOn(profile?.date_of_birth, todayInIndia());
  return {
    age,
    gender: profile?.gender ?? null,
    sports: [profile?.athlete_sports ?? []].flat().flatMap((row) => [row.primary_sport, ...(row.secondary_sports ?? [])]).filter((sport): sport is string => Boolean(sport)),
    isMinor: age !== null && age < 18,
    hasApplicationConsent: Boolean(consents?.length),
  };
});
