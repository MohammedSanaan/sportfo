import type { Metadata } from "next";
import { EditPosting } from "@/features/opportunities/components/EditPosting";

export const metadata: Metadata = { title: "Edit job | SportFo" };

export default async function Page({ params }: PageProps<"/workspace/organisations/[orgSlug]/jobs/[postingId]/edit">) {
  const { orgSlug, postingId } = await params;
  return <EditPosting kind="job" orgSlug={orgSlug} id={postingId} />;
}
