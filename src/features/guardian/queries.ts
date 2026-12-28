import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

type Client = SupabaseClient<Database>;

export interface GuardianChild {
  link_id: string;
  child_id: string;
  relationship: string;
  status: "pending" | "verified" | "rejected";
  name: string;
  is_minor: boolean;
  date_of_birth: string | null;
  sportfo_id: string | null;
  is_public: boolean | null;
  public_slug: string | null;
  review_status: string | null;
  review_reason: string | null;
  activity: { applications: number; events: number; contacts: number } | null;
}

export interface InstitutionRecord {
  id: string;
  organisation: string;
  cohort: string;
  name: string;
  is_mine: boolean;
  status: string;
  waiting_for_child: boolean;
}

/** Null means the read failed, which pages must not show as "no children". */
export async function getChildren(supabase: Client): Promise<GuardianChild[] | null> {
  const { data, error } = await supabase.rpc("get_guardian_children");
  if (error) console.error("get_guardian_children failed:", error);
  return error ? null : (data as unknown as GuardianChild[]);
}

export async function getInstitutionRecords(supabase: Client): Promise<InstitutionRecord[]> {
  const { data, error } = await supabase.rpc("get_my_institution_records");
  if (error) console.error("get_my_institution_records failed:", error);
  return (data as unknown as InstitutionRecord[] | null) ?? [];
}

export async function getPendingCorrection(supabase: Client, userId: string): Promise<string | null> {
  const { data, error } = await supabase.from("date_of_birth_corrections").select("requested_dob").eq("user_id", userId).eq("status", "pending").maybeSingle();
  if (error) console.error("getPendingCorrection failed:", error);
  return data?.requested_dob ?? null;
}
