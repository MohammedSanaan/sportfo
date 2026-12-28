import type { Metadata } from "next";
import { requireOrg } from "@/features/organisations/get-org";
import { EntryDetail } from "@/features/talent/components/EntryDetail";

export const metadata: Metadata = { title: "Pipeline entry | SportFo" };

export default async function OrgPipelineEntryPage({ params }: PageProps<"/workspace/organisations/[orgSlug]/talent/[entryId]">) {
  const { orgSlug, entryId } = await params;
  const { org, role, user, supabase } = await requireOrg(orgSlug, ["owner", "admin", "recruiter", "coach"]);
  const verified = org.verification_status === "verified";
  return <EntryDetail supabase={supabase} userId={user.id} entryId={entryId} org={org} basePath={`/workspace/organisations/${org.slug}/talent`} canManage={verified && role !== "coach"} canCoach={verified && role !== "recruiter"} />;
}
