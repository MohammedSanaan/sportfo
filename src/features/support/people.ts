import type { SupabaseClient } from "@supabase/supabase-js";
import { getMemberCards, type MemberCard } from "@/lib/access/member-cards";
import type { Database } from "@/types/supabase";

/** Under-18s the signed-in person is the verified guardian of. */
export async function getChildren(supabase: SupabaseClient<Database>, userId: string): Promise<MemberCard[]> {
  const { data, error } = await supabase.from("guardian_links").select("child_user_id").eq("guardian_user_id", userId).eq("status", "verified");
  if (error) console.error("Loading children failed:", error);
  const cards = await getMemberCards(supabase, (data ?? []).map((link) => link.child_user_id));
  return [...cards.values()].filter((card) => card.isJunior);
}
