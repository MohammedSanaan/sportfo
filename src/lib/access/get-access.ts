import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/auth-user";

export type PlatformRole = "moderator" | "reviewer" | "support" | "assessor" | "scout";
export type OrgRole = "owner" | "admin" | "recruiter" | "organiser" | "coach" | "staff";

export interface OrganisationAccess {
  id: string;
  slug: string;
  name: string;
  kind: string;
  role: OrgRole;
  verification_status: string;
}

export interface Access {
  is_admin: boolean;
  is_minor: boolean;
  platform_roles: PlatformRole[];
  /** Submitted registration types, most recent first. */
  registrations: string[];
  organisations: OrganisationAccess[];
  /** Pending or verified children linked to this account as guardian. */
  children: number;
  unread_notifications: number;
}

const NO_ACCESS: Access = {
  is_admin: false,
  is_minor: false,
  platform_roles: [],
  registrations: [],
  organisations: [],
  children: 0,
  unread_notifications: 0,
};

// What the signed-in person may see in the interface. This only decides
// which navigation and buttons to show; the database's RLS policies and
// RPC checks are what actually authorise every read and write.
export const getAccess = cache(async (): Promise<Access> => {
  const user = await getAuthUser();
  if (!user) return NO_ACCESS;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_my_access");
  if (error) {
    console.error("get_my_access failed:", error);
    return NO_ACCESS;
  }
  return { ...NO_ACCESS, ...(data as unknown as Partial<Access> | null) };
});

/** Page guard: returns the session user and access, or redirects to sign-in and back. */
export async function requireUser(returnTo: string) {
  const user = await getAuthUser();
  if (!user) redirect(`/auth?next=${encodeURIComponent(returnTo)}`);
  return { user, access: await getAccess(), supabase: await createClient() };
}

export function hasPlatformRole(access: Access, role: PlatformRole): boolean {
  return access.is_admin || access.platform_roles.includes(role);
}

export function organisationsWithRole(access: Access, roles: OrgRole[]): OrganisationAccess[] {
  return access.organisations.filter((org) => roles.includes(org.role));
}
