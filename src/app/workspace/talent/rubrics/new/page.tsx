import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NewRubric } from "@/features/talent/components/RubricPages";
import { hasPlatformRole, requireUser } from "@/lib/access/get-access";

export const metadata: Metadata = { title: "New rubric | SportFo" };

export default async function NewRubricPage() {
  const { access } = await requireUser("/workspace/talent/rubrics/new");
  if (!hasPlatformRole(access, "scout")) redirect("/workspace/talent");
  return <NewRubric basePath="/workspace/talent/rubrics" />;
}
