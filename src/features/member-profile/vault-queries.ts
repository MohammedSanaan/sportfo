import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

const OPEN_REVIEW = ["submitted", "under_review", "clarification"];

/** Paths of the member's documents that are evidence in a review still open. */
export async function getPathsUnderReview(supabase: SupabaseClient<Database>, userId: string): Promise<Set<string>> {
  const [requests, links] = await Promise.all([
    supabase.from("verification_requests").select("evidence_paths").eq("requester_id", userId).in("status", OPEN_REVIEW),
    supabase.from("guardian_links").select("evidence_path").eq("guardian_user_id", userId).eq("status", "pending"),
  ]);
  if (requests.error || links.error) console.error("getPathsUnderReview failed:", requests.error ?? links.error);
  return new Set([...(requests.data ?? []).flatMap((row) => row.evidence_paths), ...(links.data ?? []).flatMap((row) => row.evidence_path ?? [])]);
}

export async function isUnderReview(supabase: SupabaseClient<Database>, userId: string, path: string): Promise<boolean> {
  return (await getPathsUnderReview(supabase, userId)).has(path);
}
