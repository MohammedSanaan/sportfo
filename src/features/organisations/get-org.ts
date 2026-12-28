import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/access/get-access";
import type { OrgRole } from "./roles";

export type { OrgRole } from "./roles";

const getMembership = cache(async (orgSlug: string) => {
  const { user, access, supabase } = await requireUser(`/workspace/organisations/${orgSlug}`);
  const { data, error } = await supabase
    .from("organisation_members")
    .select("role, organisations!inner(*)")
    .eq("user_id", user.id)
    .eq("status", "active")
    .eq("organisations.slug", orgSlug)
    .neq("organisations.status", "archived")
    .maybeSingle();
  if (error) throw new Error(`Loading organisation failed: ${error.message}`);
  return { user, access, supabase, membership: data };
});

/**
 * Page guard for everything under /workspace/organisations/[orgSlug]. People
 * who aren't active members get a 404, so the page never confirms that a
 * private organisation exists. Members without one of `roles` go back to the
 * overview, which tells them why.
 */
export async function requireOrg(orgSlug: string, roles?: OrgRole[]) {
  const { user, access, supabase, membership } = await getMembership(orgSlug);
  if (!membership) notFound();
  const role = membership.role as OrgRole;
  if (roles && !roles.includes(role)) redirect(`/workspace/organisations/${orgSlug}?notice=role`);
  return { org: membership.organisations, role, user, access, supabase };
}
