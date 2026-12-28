import type { Metadata } from "next";
import { PageHeader } from "@/components/workspace/PageHeader";
import { requireOrg } from "@/features/organisations/get-org";
import { RubricList } from "@/features/talent/components/RubricPages";
import { OrgTalentTabs } from "@/features/talent/components/Tabs";
import { getTalentStrings } from "@/features/talent/strings-server";

export const metadata: Metadata = { title: "Assessment rubrics | SportFo" };

export default async function OrgRubricsPage({ params }: PageProps<"/workspace/organisations/[orgSlug]/talent/rubrics">) {
  const { orgSlug } = await params;
  const { org, role, user, supabase } = await requireOrg(orgSlug, ["owner", "admin", "recruiter", "coach"]);
  const { m } = await getTalentStrings();
  return (
    <>
      <PageHeader title={m("rubric.title")} description={m("rubric.titleHint")} />
      <OrgTalentTabs active="rubrics" slug={org.slug} m={m} />
      <RubricList supabase={supabase} userId={user.id} org={org} basePath={`/workspace/organisations/${org.slug}/talent/rubrics`} canManage={org.verification_status === "verified" && role !== "coach"} />
    </>
  );
}
