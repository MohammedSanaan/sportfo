import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/supabase/env";
import type { Database } from "@/types/supabase";
import { applySportChanges, sportChanges, type SportChanges, type Sports } from "./catalog";

/** Expire this after an administrator edits the list. */
export const SPORTS_TAG = "sports";

interface StoredSports {
  changes: SportChanges;
  disciplines: Record<string, string[]>;
}

// The list is public and the same for everyone, so it is read without a
// session and shared between requests.
const loadStored = unstable_cache(
  async (): Promise<StoredSports> => {
    const { url, anonKey } = getSupabaseEnv();
    const supabase = createClient<Database>(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await supabase.from("taxonomy_sports").select("name, categories, is_active, taxonomy_disciplines(name, is_active)");
    // Thrown so that a failure is never what gets cached.
    if (error) throw new Error(error.message);
    if (data.length === 0) throw new Error("The sports list is empty");
    return {
      changes: sportChanges(data),
      disciplines: Object.fromEntries(
        data.map((row) => [row.name, row.taxonomy_disciplines.filter((item) => item.is_active).map((item) => item.name)] as const).filter(([, names]) => names.length > 0),
      ),
    };
  },
  ["sports-list"],
  { tags: [SPORTS_TAG], revalidate: 300 },
);

const getStored = cache(async (): Promise<StoredSports | null> => {
  try {
    return await loadStored();
  } catch (error) {
    console.error("Loading the sports list failed; using the built-in one:", error);
    return null;
  }
});

/** For SportsProvider: null when nothing differs from the built-in list. */
export async function getSportChanges(): Promise<SportChanges | null> {
  const changes = (await getStored())?.changes;
  return changes && (changes.set.length > 0 || changes.off.length > 0) ? changes : null;
}

export const getSports = cache(async (): Promise<Sports> => applySportChanges(await getSportChanges()));

/** Null when the list couldn't be read. */
export async function getDisciplines(): Promise<Record<string, string[]> | null> {
  return (await getStored())?.disciplines ?? null;
}
