import type { Metadata } from "next";
import { requireOrg } from "@/features/organisations/get-org";
import { RubricDetail } from "@/features/talent/components/RubricPages";

export const metadata: Metadata = { title: "Rubric | SportFo" };

export default async function OrgRubricPage({ params, searchParams }: PageProps<"/workspace/organisations/[orgSlug]/talent/rubrics/[id]">) {
  const { orgSlug, id } = await params;
  const { org, role, user, supabase } = await requireOrg(orgSlug, ["owner", "admin", "recruiter", "coach"]);
  const { version, edit } = await searchParams;
  return <RubricDetail supabase={supabase} userId={user.id} org={org} basePath={`/workspace/organisations/${org.slug}/talent/rubrics`} canManage={org.verification_status === "verified" && role !== "coach"} rubricId={id} version={String(version ?? "")} edit={edit === "1"} />;
}
