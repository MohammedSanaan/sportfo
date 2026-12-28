import type { Metadata } from "next";
import { ApplyPage } from "@/features/applications/components/ApplyPage";

export const metadata: Metadata = { title: "Apply | SportFo", robots: { index: false } };

export default async function Page({ params }: PageProps<"/jobs/[slug]/apply">) {
  return <ApplyPage kind="job" slug={(await params).slug} />;
}
