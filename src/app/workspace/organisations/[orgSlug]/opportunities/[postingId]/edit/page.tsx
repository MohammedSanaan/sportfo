import type { Metadata } from "next";
import { EditPosting } from "@/features/opportunities/components/EditPosting";

export const metadata: Metadata = { title: "Edit opportunity | SportFo" };

export default async function Page({ params }: PageProps<"/workspace/organisations/[orgSlug]/opportunities/[postingId]/edit">) {
  const { orgSlug, postingId } = await params;
  return <EditPosting kind="opportunity" orgSlug={orgSlug} id={postingId} />;
}
