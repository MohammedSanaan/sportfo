// What each organisation role may open. This only shapes the interface: the
// database checks every read and write again.
export type OrgRole = "owner" | "admin" | "recruiter" | "organiser" | "coach" | "staff";

export const ORG_ROLES: OrgRole[] = ["owner", "admin", "recruiter", "organiser", "coach", "staff"];
export const MANAGER_ROLES: OrgRole[] = ["owner", "admin"];

export type OrgTab =
  | "overview" | "members" | "teams" | "opportunities" | "jobs" | "events" | "support" | "talent" | "activity" | "settings";

const TAB_ROLES: Record<OrgTab, OrgRole[]> = {
  overview: ORG_ROLES,
  members: ORG_ROLES,
  teams: ORG_ROLES,
  opportunities: ["owner", "admin", "recruiter", "organiser"],
  jobs: ["owner", "admin", "recruiter"],
  events: ["owner", "admin", "organiser"],
  support: MANAGER_ROLES,
  talent: ["owner", "admin", "recruiter", "coach"],
  activity: MANAGER_ROLES,
  settings: MANAGER_ROLES,
};

export function tabsForRole(role: OrgRole): OrgTab[] {
  return (Object.keys(TAB_ROLES) as OrgTab[]).filter((tab) => TAB_ROLES[tab].includes(role));
}

export function tabPath(orgSlug: string, tab: OrgTab): string {
  const base = `/workspace/organisations/${orgSlug}`;
  return tab === "overview" ? base : `${base}/${tab}`;
}

/** Roles the person may hand out. Only an owner can create another admin; ownership moves by transfer. */
export function assignableRoles(role: OrgRole): OrgRole[] {
  if (role === "owner") return ["admin", "recruiter", "organiser", "coach", "staff"];
  if (role === "admin") return ["recruiter", "organiser", "coach", "staff"];
  return [];
}

/** Whether someone with `actor` may change or remove a member who holds `target`. */
export function canManageMember(actor: OrgRole, target: OrgRole): boolean {
  return target !== "owner" && (actor === "owner" || (actor === "admin" && target !== "admin"));
}
