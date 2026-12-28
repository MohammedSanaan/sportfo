import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { formatDate } from "@/lib/format-date";
import type { VaultDocument } from "./components/EvidencePicker";

export async function getVaultDocuments(supabase: SupabaseClient<Database>, userId: string, locale: string): Promise<VaultDocument[]> {
  const { data, error } = await supabase
    .from("member_documents").select("path, title, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(200);
  if (error) console.error("vault documents failed:", error);
  return (data ?? []).map((row) => ({ path: row.path, title: row.title, detail: formatDate(row.created_at, locale) }));
}
