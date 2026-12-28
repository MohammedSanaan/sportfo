import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/supabase";
import type { DisclosedDocument } from "./status";

/** Which of the shared documents the viewer can still open; row policies answer. */
export async function loadReadableDocuments(supabase: SupabaseClient<Database>, documents: Json | undefined): Promise<Set<string>> {
  const ids = ((documents ?? []) as unknown as DisclosedDocument[]).map((document) => document.id);
  if (ids.length === 0) return new Set();
  const { data, error } = await supabase.from("member_documents").select("id").in("id", ids);
  if (error) console.error("Loading shared documents failed:", error);
  return new Set((data ?? []).map((row) => row.id));
}
