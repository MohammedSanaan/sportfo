import type { Metadata } from "next";
import { PageHeader } from "@/components/workspace/PageHeader";
import { AssessmentList } from "@/features/talent/components/AssessmentList";
import { ScoutTabs } from "@/features/talent/components/Tabs";
import { pageNumber } from "@/features/talent/constants";
import { getTalentStrings } from "@/features/talent/strings-server";
import { requireUser } from "@/lib/access/get-access";

export const metadata: Metadata = { title: "Your assessments | SportFo" };

export default async function AssessmentsPage({ searchParams }: PageProps<"/workspace/talent/assessments">) {
  const { user, access, supabase } = await requireUser("/workspace/talent/assessments");
  const { m } = await getTalentStrings();
  return (
    <>
      <PageHeader title={m("assess.listTitle")} description={m("assess.listHint")} />
      <ScoutTabs active="assessments" access={access} m={m} />
      <AssessmentList supabase={supabase} scope={{ assessorId: user.id }} path="/workspace/talent/assessments" page={pageNumber((await searchParams).page)} />
    </>
  );
}
