import type { Metadata } from "next";
import { ManageList } from "@/features/opportunities/components/ManageList";

export const metadata: Metadata = { title: "Manage jobs | SportFo" };

export default async function Page({ params, searchParams }: PageProps<"/workspace/organisations/[orgSlug]/jobs">) {
  return <ManageList kind="job" orgSlug={(await params).orgSlug} searchParams={await searchParams} />;
}
