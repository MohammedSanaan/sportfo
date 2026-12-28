import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/workspace/PageHeader";
import { buttonClass } from "@/components/workspace/button-class";
import { requireOrg } from "@/features/organisations/get-org";
import { PipelineBoard } from "@/features/talent/components/PipelineBoard";
import { OrgTalentTabs } from "@/features/talent/components/Tabs";
import { pageNumber } from "@/features/talent/constants";
import { getTalentStrings } from "@/features/talent/strings-server";

export const metadata: Metadata = { title: "Talent pipeline | SportFo" };

export default async function OrgTalentPage({ params, searchParams }: PageProps<"/workspace/organisations/[orgSlug]/talent">) {
  const { orgSlug } = await params;
  const { org, role, supabase } = await requireOrg(orgSlug, ["owner", "admin", "recruiter", "coach"]);
  const { m } = await getTalentStrings();
  const query = await searchParams;
  const verified = org.verification_status === "verified";
  const canManage = verified && role !== "coach";
  const searchHref = `/workspace/talent?as=${org.slug}`;
  return (
    <>
      <PageHeader title={m("pipeline.orgTitle")} description={m("pipeline.description")} actions={canManage ? <Link href={searchHref} className={buttonClass()}>{m("search.find")}</Link> : undefined} />
      <OrgTalentTabs active="pipeline" slug={org.slug} m={m} />
      {!verified && <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">{m("pipeline.needsVerification")}</p>}
      <PipelineBoard supabase={supabase} owner={{ orgId: org.id }} basePath={`/workspace/organisations/${org.slug}/talent`} searchHref={searchHref} canManage={canManage} view={query.view === "closed" ? "closed" : "open"} page={pageNumber(query.page)} />
    </>
  );
}
