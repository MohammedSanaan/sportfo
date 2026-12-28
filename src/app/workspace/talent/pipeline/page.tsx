import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { PipelineBoard } from "@/features/talent/components/PipelineBoard";
import { ScoutTabs } from "@/features/talent/components/Tabs";
import { pageNumber } from "@/features/talent/constants";
import { getTalentStrings } from "@/features/talent/strings-server";
import { hasPlatformRole, requireUser } from "@/lib/access/get-access";

export const metadata: Metadata = { title: "Your talent pipeline | SportFo" };

export default async function PipelinePage({ searchParams }: PageProps<"/workspace/talent/pipeline">) {
  const { user, access, supabase } = await requireUser("/workspace/talent/pipeline");
  if (!hasPlatformRole(access, "scout")) redirect("/workspace/talent");
  const { m } = await getTalentStrings();
  const query = await searchParams;
  return (
    <>
      <PageHeader title={m("pipeline.title")} description={m("pipeline.description")} />
      <ScoutTabs active="pipeline" access={access} m={m} />
      <PipelineBoard supabase={supabase} owner={{ scoutId: user.id }} basePath="/workspace/talent/pipeline" searchHref="/workspace/talent" canManage view={query.view === "closed" ? "closed" : "open"} page={pageNumber(query.page)} />
    </>
  );
}
