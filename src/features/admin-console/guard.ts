import { requireUser, hasPlatformRole, type Access } from "@/lib/access/get-access";

export type StaffRole = "admin" | "moderator" | "reviewer" | "support";

export const ADMIN_SECTIONS: Array<{ key: string; role: StaffRole | "any" }> = [
  { key: "dashboard", role: "any" }, { key: "verification", role: "reviewer" }, { key: "review", role: "moderator" }, { key: "reports", role: "moderator" },
  { key: "support", role: "support" }, { key: "roles", role: "admin" }, { key: "taxonomy", role: "admin" }, { key: "audit", role: "admin" }, { key: "settings", role: "admin" },
];

export function canOpen(access: Access, role: StaffRole | "any"): boolean {
  if (role === "admin") return access.is_admin;
  if (role === "any") return (["moderator", "reviewer", "support"] as const).some((each) => hasPlatformRole(access, each));
  return hasPlatformRole(access, role);
}

/** Every admin page calls this; layouts don't re-run on client navigation. The RPCs and RLS check again. */
export async function requireStaff(path: string, role: StaffRole | "any") {
  const session = await requireUser(path);
  return { ...session, allowed: canOpen(session.access, role) };
}
