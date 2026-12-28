import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type { Access } from "@/lib/access/get-access";
import { loadAthleteDraft } from "@/lib/athlete/registration-draft";
import { calculateProfileStrength } from "@/lib/athlete/profile-strength";
import { getRegistrationCategoryByType } from "@/lib/registration/categories";
import { todayInIndia } from "@/lib/format-date";
import { getNextSteps } from "./next-steps";

export async function getHomeData(supabase: SupabaseClient<Database>, userId: string, access: Access) {
  const isAthlete = access.registrations.includes("athlete");
  const [identity, draftRows, athlete, links, consents, clarifications, invitations, calendar, updates] = await Promise.all([
    supabase.from("registrations").select("display_name").eq("user_id", userId).eq("status", "submitted").order("registered_at", { ascending: false }).limit(1),
    supabase.from("registrations").select("registration_type").eq("user_id", userId).neq("status", "submitted").order("updated_at", { ascending: false }).limit(1),
    isAthlete ? loadAthleteDraft(supabase, userId) : null,
    supabase.from("guardian_links").select("id", { count: "exact", head: true }).eq("child_user_id", userId).eq("status", "verified"),
    supabase.from("guardian_consents").select("id", { count: "exact", head: true }).eq("child_user_id", userId).eq("purpose", "platform_participation").eq("status", "granted"),
    supabase.from("verification_requests").select("id", { count: "exact", head: true }).eq("requester_id", userId).eq("status", "clarification"),
    supabase.from("organisation_members").select("org_id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "invited"),
    supabase.from("calendar_entries").select("id, title, location, starts_at, all_day, href").eq("user_id", userId).gte("starts_at", new Date().toISOString()).order("starts_at").limit(5),
    supabase.from("notifications").select("id, title, body, href, read_at, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(5),
  ]);

  for (const result of [identity, draftRows, links, consents, clarifications, invitations, calendar, updates]) {
    if (result.error) console.error("workspace home query failed:", result.error);
  }

  const draft = athlete?.draft ?? null;
  const strength = draft ? calculateProfileStrength(draft) : null;
  const draftCategory = getRegistrationCategoryByType(draftRows.data?.[0]?.registration_type ?? "");
  const draftHref = !draftCategory ? null : draftCategory.id === "athlete" ? "/athlete/register" : `/register/${draftCategory.slug}`;

  const sport = draft?.sport?.primary_sport ?? null;
  const open = await openOpportunities(supabase, sport);

  return {
    open,
    name: draft?.profile.full_name ?? identity.data?.[0]?.display_name ?? null,
    sport,
    record: draft && strength
      ? {
          percent: strength.percentage,
          achievements: draft.achievements.length,
          verified: draft.achievements.filter((item) => item.verification_status === "verified").length,
        }
      : null,
    steps: getNextSteps({
      access,
      draftHref,
      strength,
      hasVerifiedGuardian: (links.count ?? 0) > 0,
      hasPlatformConsent: (consents.count ?? 0) > 0,
      clarifications: clarifications.count ?? 0,
      invitations: invitations.count ?? 0,
    }),
    calendar: calendar.data ?? [],
    updates: updates.data ?? [],
  };
}

// Newest listings still open, in the member's sport or open to any sport.
async function openOpportunities(supabase: SupabaseClient<Database>, sport: string | null) {
  let query = supabase
    .from("postings")
    .select("id, slug, title, city, state, deadline, organisations(name)")
    .eq("kind", "opportunity")
    .eq("status", "published")
    .or(`deadline.is.null,deadline.gte.${todayInIndia()}`);
  if (sport) query = query.or(`sport.is.null,sport.eq."${sport.replace(/["\\]/g, "")}"`);
  const { data, error } = await query.order("published_at", { ascending: false }).limit(4);
  if (error) console.error("workspace home opportunities failed:", error);
  return data ?? [];
}
