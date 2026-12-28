import type { Metadata } from "next";
import { ManagePosting } from "@/features/opportunities/components/ManagePosting";

export const metadata: Metadata = { title: "Manage job | SportFo" };

export default async function Page({ params, searchParams }: PageProps<"/workspace/organisations/[orgSlug]/jobs/[postingId]">) {
  const { orgSlug, postingId } = await params;
  return <ManagePosting kind="job" orgSlug={orgSlug} id={postingId} searchParams={await searchParams} />;
}
