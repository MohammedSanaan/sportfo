import type { Metadata } from "next";
import { requireOrg } from "@/features/organisations/get-org";
import { NewRubric } from "@/features/talent/components/RubricPages";

export const metadata: Metadata = { title: "New rubric | SportFo" };

export default async function NewOrgRubricPage({ params }: PageProps<"/workspace/organisations/[orgSlug]/talent/rubrics/new">) {
  const { orgSlug } = await params;
  const { org } = await requireOrg(orgSlug, ["owner", "admin", "recruiter"]);
  return <NewRubric org={org} basePath={`/workspace/organisations/${org.slug}/talent/rubrics`} />;
}
