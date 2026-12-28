import type { Metadata } from "next";
import { EditPosting } from "@/features/opportunities/components/EditPosting";

export const metadata: Metadata = { title: "Post a job | SportFo" };

export default async function Page({ params }: PageProps<"/workspace/organisations/[orgSlug]/jobs/new">) {
  return <EditPosting kind="job" orgSlug={(await params).orgSlug} />;
}
