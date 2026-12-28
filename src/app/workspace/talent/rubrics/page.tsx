import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { RubricList } from "@/features/talent/components/RubricPages";
import { ScoutTabs } from "@/features/talent/components/Tabs";
import { getTalentStrings } from "@/features/talent/strings-server";
import { hasPlatformRole, requireUser } from "@/lib/access/get-access";

export const metadata: Metadata = { title: "Your rubrics | SportFo" };

export default async function RubricsPage() {
  const { user, access, supabase } = await requireUser("/workspace/talent/rubrics");
  if (!hasPlatformRole(access, "scout")) redirect("/workspace/talent");
  const { m } = await getTalentStrings();
  return (
    <>
      <PageHeader title={m("rubric.title")} description={m("rubric.titleHint")} />
      <ScoutTabs active="rubrics" access={access} m={m} />
      <RubricList supabase={supabase} userId={user.id} basePath="/workspace/talent/rubrics" canManage />
    </>
  );
}
