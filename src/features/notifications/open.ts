import type { SupabaseClient } from "@supabase/supabase-js";
import { isUuid } from "@/features/messages/is-uuid";
import { resolveSafeNextPath } from "@/lib/auth/safe-redirect";
import type { Database } from "@/types/supabase";

const LIST = "/workspace/notifications";

/** Marks one of the member's own notifications read and returns where it leads. */
export async function openNotification(supabase: SupabaseClient<Database>, id: string): Promise<string> {
  if (!isUuid(id)) return LIST;
  const { data, error } = await supabase.from("notifications").select("href, read_at").eq("id", id).maybeSingle();
  if (error) console.error("notifications failed:", error);
  if (!data) return LIST;
  if (!data.read_at) {
    const update = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
    if (update.error) console.error("marking a notification read failed:", update.error);
  }
  return resolveSafeNextPath(data.href) ?? LIST;
}
