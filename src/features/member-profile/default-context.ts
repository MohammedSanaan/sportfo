import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type { Access } from "@/lib/access/get-access";

const ROLE_HOME: Record<string, string> = {
  athlete: "/workspace/journey",
  academy_coach_parent: "/workspace/organisations",
  performance_expert: "/workspace/services",
  media_creator: "/workspace/services",
  management_legal: "/workspace/services",
  event_operations: "/events",
  sponsor_csr: "/workspace/support",
  talent_analytics: "/workspace/talent",
};

/** Where a saved "opens first" choice leads. Unknown or lost contexts fall back to home. */
export function contextHref(context: string | null, access: Pick<Access, "organisations">): string {
  if (context === "guardian") return "/workspace/guardian";
  const org = context?.startsWith("org:") ? access.organisations.find((item) => item.id === context.slice(4)) : undefined;
  if (org) return `/workspace/organisations/${org.slug}`;
  return ROLE_HOME[context?.replace(/^role:/, "") ?? ""] ?? "/workspace";
}

export async function getDefaultContextHref(supabase: SupabaseClient<Database>, access: Pick<Access, "organisations">): Promise<string> {
  const { data, error } = await supabase.rpc("get_default_context");
  if (error) console.error("get_default_context failed:", error);
  return contextHref(data ?? null, access);
}
