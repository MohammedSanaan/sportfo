import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

type Client = SupabaseClient<Database>;
export const ROSTER_STATUSES = ["provisional", "consent_pending", "active", "left"] as const;
export const STATUS_TONES: Record<string, "neutral" | "warning" | "success"> = { provisional: "neutral", consent_pending: "warning", active: "success", left: "neutral" };

/** Mirrors private.roster_row. Contact fields are null when the member hasn't allowed sharing. */
export interface RosterMember {
  id: string;
  org_id?: string;
  cohort_id: string;
  cohort?: string;
  full_name: string;
  date_of_birth: string;
  is_minor: boolean;
  gender: string | null;
  sport: string | null;
  city: string | null;
  state: string | null;
  roll_number: string | null;
  source: "import" | "assisted";
  assisted_reason: string | null;
  agreement_method: string | null;
  created_at: string;
  created_by: string | null;
  member_claimed_at: string | null;
  guardian_claimed_at: string | null;
  status: (typeof ROSTER_STATUSES)[number];
  sharing: boolean;
  phone: string | null;
  email: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  guardian_relationship: string | null;
  sportfo_id: string | null;
  consents: string[] | null;
  claim_expires_at: string | null;
}

export interface CohortSummary {
  cohort_id: string;
  name: string;
  season: string | null;
  archived: boolean;
  total: number;
  provisional: number;
  consent_pending: number;
  active: number;
}

export async function getCohorts(supabase: Client, orgId: string): Promise<CohortSummary[]> {
  const { data, error } = await supabase.rpc("get_institution_summary", { p_org: orgId });
  if (error) throw new Error(`get_institution_summary failed: ${error.message}`);
  return data as unknown as CohortSummary[];
}

export async function getMember(supabase: Client, orgId: string, id: string): Promise<RosterMember | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await supabase.rpc("get_provisional_member", { p_id: id });
  if (error) throw new Error(`get_provisional_member failed: ${error.message}`);
  const member = data as unknown as RosterMember | null;
  return member?.org_id === orgId ? member : null;
}
