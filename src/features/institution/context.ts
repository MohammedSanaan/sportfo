import { cache } from "react";
import { notFound } from "next/navigation";
import { requireUser, type Access, type OrganisationAccess } from "@/lib/access/get-access";

const KINDS = ["school", "college", "university", "academy"];
const ROLES = ["owner", "admin", "staff", "coach"];

export const onboardingOrganisations = (access: Access) => access.organisations.filter((org) => KINDS.includes(org.kind) && ROLES.includes(org.role));
export const isManager = (org: OrganisationAccess) => org.role === "owner" || org.role === "admin";

/** Resolves the institution in the URL, or 404s if this person has no onboarding role there. */
export const requireInstitution = cache(async (orgSlug: string) => {
  const session = await requireUser(`/workspace/institution/${orgSlug}`);
  const org = onboardingOrganisations(session.access).find((item) => item.slug === orgSlug);
  if (!org) notFound();
  return { ...session, org, isManager: isManager(org), base: `/workspace/institution/${org.slug}` };
});
