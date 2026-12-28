import type { SupabaseClient } from "@supabase/supabase-js";
import { todayInIndia } from "@/lib/format-date";
import type { Database } from "@/types/supabase";
import { likePattern } from "./params";

export interface OrganisationFilters { q?: string; kind?: string; sport?: string; state?: string; verified?: boolean }

export async function searchOrganisations(supabase: SupabaseClient<Database>, filters: OrganisationFilters, page: number, pageSize: number) {
  // RLS also shows members their own private organisations, so a public
  // list has to ask for public ones explicitly.
  let query = supabase
    .from("organisations")
    .select("id, slug, name, kind, tagline, sports, city, state, logo_path, verification_status, verified_until", { count: "exact" })
    .eq("is_public", true).eq("status", "active");
  if (filters.q) query = query.ilike("name", likePattern(filters.q));
  if (filters.kind) query = query.eq("kind", filters.kind);
  if (filters.sport) query = query.contains("sports", [filters.sport]);
  if (filters.state) query = query.eq("state", filters.state);
  if (filters.verified) query = query.eq("verification_status", "verified").or(`verified_until.is.null,verified_until.gte.${todayInIndia()}`);
  const { data, error, count } = await query.order("name").order("id").range((page - 1) * pageSize, page * pageSize - 1);
  // Asking past the last page is an empty page, not a failure.
  const failed = Boolean(error) && error?.code !== "PGRST103";
  if (failed) console.error("searchOrganisations failed:", error);
  return { organisations: data ?? [], total: count ?? 0, failed };
}

export type PublicOrganisation = Awaited<ReturnType<typeof searchOrganisations>>["organisations"][number];
