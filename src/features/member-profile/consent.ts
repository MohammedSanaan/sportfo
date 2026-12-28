import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type { Access } from "@/lib/access/get-access";

/** For showing or hiding options only. The database checks consent again on every write. */
export async function mayBeVisible(supabase: SupabaseClient<Database>, userId: string, access: Access): Promise<boolean> {
  if (!access.is_minor) return true;
  const { data, error } = await supabase.from("guardian_consents").select("id, guardian_links!inner(status)")
    .eq("child_user_id", userId).eq("purpose", "profile_visibility").eq("status", "granted").eq("guardian_links.status", "verified").limit(1);
  if (error) console.error("mayBeVisible failed:", error);
  return Boolean(data?.length);
}
