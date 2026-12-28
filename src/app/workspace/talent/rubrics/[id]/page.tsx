import type { Metadata } from "next";
import { RubricDetail } from "@/features/talent/components/RubricPages";
import { hasPlatformRole, requireUser } from "@/lib/access/get-access";

export const metadata: Metadata = { title: "Rubric | SportFo" };

export default async function RubricPage({ params, searchParams }: PageProps<"/workspace/talent/rubrics/[id]">) {
  const { id } = await params;
  const { user, access, supabase } = await requireUser(`/workspace/talent/rubrics/${id}`);
  const { version, edit } = await searchParams;
  return <RubricDetail supabase={supabase} userId={user.id} basePath="/workspace/talent/rubrics" canManage={hasPlatformRole(access, "scout")} rubricId={id} version={String(version ?? "")} edit={edit === "1"} />;
}
