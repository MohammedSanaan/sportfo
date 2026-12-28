import type { Metadata } from "next";
import { EditPosting } from "@/features/opportunities/components/EditPosting";

export const metadata: Metadata = { title: "Post an opportunity | SportFo" };

export default async function Page({ params }: PageProps<"/workspace/organisations/[orgSlug]/opportunities/new">) {
  return <EditPosting kind="opportunity" orgSlug={(await params).orgSlug} />;
}
