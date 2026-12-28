import type { Access } from "@/lib/access/get-access";

export type NavIcon =
  | "home" | "profile" | "journey" | "goals" | "vault" | "verification" | "calendar" | "messages" | "notifications"
  | "network" | "opportunities" | "jobs" | "events" | "services" | "support" | "people" | "applications" | "guardian"
  | "organisations" | "institution" | "talent" | "scouting" | "listings" | "settings" | "admin";

export interface NavEntry { key: NavIcon; href: string }
export interface NavGroup { key: "you" | "explore" | "manage" | "platform"; items: NavEntry[] }

const INSTITUTION_KINDS = ["school", "college", "university", "academy"];
const has = (access: Access, ...types: string[]) => types.some((type) => access.registrations.includes(type));

// One list drives the sidebar, the phone drawer and the phone tab bar.
// People only see areas they can use, which keeps each role's menu short.
export function buildNav(access: Access): NavGroup[] {
  const isAthlete = has(access, "athlete");
  const isProvider = has(access, "performance_expert", "academy_coach_parent", "management_legal", "media_creator");
  const reviewsTalent = access.is_admin || access.platform_roles.some((role) => role === "scout" || role === "assessor") || has(access, "talent_analytics");
  const isStaff = access.is_admin || access.platform_roles.some((role) => role === "moderator" || role === "reviewer" || role === "support");
  const onboards = access.organisations.some((org) => INSTITUTION_KINDS.includes(org.kind) && ["owner", "admin", "staff", "coach"].includes(org.role));
  const when = (condition: boolean, ...items: NavEntry[]) => (condition ? items : []);

  const groups: NavGroup[] = [
    {
      key: "you",
      items: [
        { key: "home", href: "/workspace" },
        { key: "profile", href: "/workspace/profile" },
        ...when(isAthlete, { key: "journey", href: "/workspace/journey" }, { key: "goals", href: "/workspace/goals" }),
        ...when(isAthlete || access.children > 0, { key: "scouting", href: "/workspace/talent/me" }),
        { key: "calendar", href: "/workspace/calendar" },
        { key: "messages", href: "/workspace/messages" },
        { key: "applications", href: "/workspace/applications" },
        { key: "vault", href: "/workspace/vault" },
        { key: "verification", href: "/workspace/verification" },
        { key: "guardian", href: "/workspace/guardian" },
      ],
    },
    {
      key: "explore",
      items: [
        { key: "network", href: "/workspace/network" },
        { key: "opportunities", href: "/opportunities" },
        { key: "jobs", href: "/jobs" },
        { key: "events", href: "/events" },
        { key: "services", href: "/services" },
        { key: "support", href: "/workspace/support" },
        { key: "people", href: "/athletes" },
      ],
    },
    {
      key: "manage",
      items: [
        { key: "organisations", href: "/workspace/organisations" },
        ...when(onboards, { key: "institution", href: "/workspace/institution" }),
        ...when(isProvider, { key: "listings", href: "/workspace/services" }),
        ...when(reviewsTalent, { key: "talent", href: "/workspace/talent" }),
        { key: "settings", href: "/workspace/settings" },
      ],
    },
    { key: "platform", items: when(isStaff, { key: "admin", href: "/admin/dashboard" }) },
  ];
  return groups.filter((group) => group.items.length > 0);
}

export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/workspace") return pathname === "/workspace";
  if (href === "/admin/dashboard") return pathname.startsWith("/admin");
  // An athlete's own scouting pages sit under the scouts' area.
  if (href === "/workspace/talent" && pathname.startsWith("/workspace/talent/me")) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}
