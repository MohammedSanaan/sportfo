import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { SPORT_CATEGORIES } from "@/lib/sports/catalog";

/** Every category in use, plus the standard ones even if no sport has them yet. */
export async function getCategories(supabase: SupabaseClient<Database>): Promise<string[]> {
  const { data, error } = await supabase.from("taxonomy_sports").select("categories");
  if (error) console.error("taxonomy categories failed:", error);
  return [...new Set([...SPORT_CATEGORIES, ...(data ?? []).flatMap((row) => row.categories)])].sort((a, b) => a.localeCompare(b));
}
