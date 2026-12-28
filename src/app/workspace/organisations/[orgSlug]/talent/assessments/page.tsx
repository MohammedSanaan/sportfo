import type { Metadata } from "next";
import { PageHeader } from "@/components/workspace/PageHeader";
import { requireOrg } from "@/features/organisations/get-org";
import { AssessmentList } from "@/features/talent/components/AssessmentList";
import { OrgTalentTabs } from "@/features/talent/components/Tabs";
import { pageNumber } from "@/features/talent/constants";
import { getTalentStrings } from "@/features/talent/strings-server";

export const metadata: Metadata = { title: "Talent assessments | SportFo" };

export default async function OrgAssessmentsPage({ params, searchParams }: PageProps<"/workspace/organisations/[orgSlug]/talent/assessments">) {
  const { orgSlug } = await params;
  const { org, supabase } = await requireOrg(orgSlug, ["owner", "admin", "recruiter", "coach"]);
  const { m } = await getTalentStrings();
  return (
    <>
      <PageHeader title={m("assess.orgTitle")} description={m("assess.orgHint")} />
      <OrgTalentTabs active="assessments" slug={org.slug} m={m} />
      <AssessmentList supabase={supabase} scope={{ orgId: org.id }} path={`/workspace/organisations/${org.slug}/talent/assessments`} page={pageNumber((await searchParams).page)} />
    </>
  );
}
