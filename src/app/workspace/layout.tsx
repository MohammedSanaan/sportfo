import { redirect } from "next/navigation";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
import { getAuthUser } from "@/lib/supabase/auth-user";

// Layouts don't re-run on client navigation, so this is a convenience
// redirect. Every page also calls requireUser(), and RLS has the last word.
export default async function WorkspaceLayout({ children }: LayoutProps<"/workspace">) {
  if (!(await getAuthUser())) redirect("/auth?next=/workspace");
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
