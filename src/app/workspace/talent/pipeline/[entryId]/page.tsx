import type { Metadata } from "next";
import { EntryDetail } from "@/features/talent/components/EntryDetail";
import { requireUser } from "@/lib/access/get-access";

export const metadata: Metadata = { title: "Pipeline entry | SportFo" };

export default async function PipelineEntryPage({ params }: PageProps<"/workspace/talent/pipeline/[entryId]">) {
  const { entryId } = await params;
  const { user, supabase } = await requireUser(`/workspace/talent/pipeline/${entryId}`);
  return <EntryDetail supabase={supabase} userId={user.id} entryId={entryId} basePath="/workspace/talent/pipeline" canManage canCoach />;
}
