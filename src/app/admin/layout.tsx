import { redirect } from "next/navigation";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
import { AdminNav } from "@/features/admin-console/components/AdminNav";
import { ADMIN_SECTIONS, canOpen } from "@/features/admin-console/guard";
import { getAccess } from "@/lib/access/get-access";
import { getAuthUser } from "@/lib/supabase/auth-user";

// Chooses which tabs to show. Each page checks its own role again, because
// layouts don't re-run on client navigation.
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  if (!(await getAuthUser())) redirect("/auth?next=/admin/dashboard");
  const access = await getAccess();
  const sections = ADMIN_SECTIONS.filter((section) => canOpen(access, section.role)).map((section) => section.key);
  return (
    <WorkspaceShell>
      {sections.length > 0 && <AdminNav sections={sections} />}
      {children}
    </WorkspaceShell>
  );
}
