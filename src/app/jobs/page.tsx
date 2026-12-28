import type { Metadata } from "next";
import { DiscoveryPage } from "@/features/opportunities/components/DiscoveryPage";

export const metadata: Metadata = { title: "Jobs in sport | SportFo", description: "Find coaching, support staff and sports business jobs from verified organisations in India." };

export default async function Page({ searchParams }: PageProps<"/jobs">) {
  return <DiscoveryPage kind="job" searchParams={await searchParams} />;
}
