import type { Metadata } from "next";
import { ManageList } from "@/features/opportunities/components/ManageList";

export const metadata: Metadata = { title: "Manage opportunities | SportFo" };

export default async function Page({ params, searchParams }: PageProps<"/workspace/organisations/[orgSlug]/opportunities">) {
  return <ManageList kind="opportunity" orgSlug={(await params).orgSlug} searchParams={await searchParams} />;
}
