import type { Metadata } from "next";
import { ManagePosting } from "@/features/opportunities/components/ManagePosting";

export const metadata: Metadata = { title: "Manage opportunity | SportFo" };

export default async function Page({ params, searchParams }: PageProps<"/workspace/organisations/[orgSlug]/opportunities/[postingId]">) {
  const { orgSlug, postingId } = await params;
  return <ManagePosting kind="opportunity" orgSlug={orgSlug} id={postingId} searchParams={await searchParams} />;
}
