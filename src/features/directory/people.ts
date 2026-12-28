import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

export const LISTABLE_ROLES = [
  "academy_coach_parent", "performance_expert", "media_creator", "management_legal", "event_operations", "sponsor_csr", "talent_analytics",
] as const;
export const PEOPLE_KINDS = ["athlete", ...LISTABLE_ROLES] as const;

export interface PeopleFilters { q?: string; kind?: string; sport?: string; state?: string }

/** Public athletes plus adults who chose to be listed. The database decides who qualifies. */
export async function searchPeople(supabase: SupabaseClient<Database>, filters: PeopleFilters, page: number, pageSize: number) {
  const { data, error } = await supabase.rpc("search_public_people", {
    p_query: filters.q || undefined,
    p_kind: filters.kind || undefined,
    p_sport: filters.sport || undefined,
    p_state: filters.state || undefined,
    p_page: page,
    p_page_size: pageSize,
  });
  if (error) console.error("search_public_people failed:", error);
  const people = data ?? [];
  return { people, total: people[0]?.total_count ?? 0, failed: Boolean(error) };
}

export type PublicPerson = Awaited<ReturnType<typeof searchPeople>>["people"][number];
