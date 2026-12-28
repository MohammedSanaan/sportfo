import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

/** Shape returned by the staff_operations RPC. Sections appear only for the role that works them. */
export interface Operations {
  verification?: {
    open: number; clarification: number; unassigned: number; overdue: number; decided: number;
    median_hours: number | null; p95_hours: number | null; by_type: Array<{ type: string; count: number }>;
  };
  reviews?: { pending: number; overdue: number; median_hours: number | null };
  reports?: { open: number; safeguarding: number; overdue: number; median_hours: number | null };
  sla: { verification_days: number; review_days: number; urgent_report_hours: number; support_minutes: number };
}

export const getOperations = cache(async (supabase: SupabaseClient<Database>): Promise<Operations | null> => {
  const { data, error } = await supabase.rpc("staff_operations");
  if (error) console.error("staff_operations failed:", error);
  return (data as unknown as Operations | null) ?? null;
});
