import type { Metadata } from "next";
import { DiscoveryPage } from "@/features/opportunities/components/DiscoveryPage";

export const metadata: Metadata = { title: "Opportunities | SportFo", description: "Find trials, scholarships, courses and camps from verified sports organisations in India." };

export default async function Page({ searchParams }: PageProps<"/opportunities">) {
  return <DiscoveryPage kind="opportunity" searchParams={await searchParams} />;
}
