import type { Metadata } from "next";
import { PostingPage } from "@/features/opportunities/components/PostingPage";
import { getPosting } from "@/features/opportunities/queries";

export async function generateMetadata({ params }: PageProps<"/jobs/[slug]">): Promise<Metadata> {
  const posting = await getPosting("job", (await params).slug);
  if (!posting) return { title: "Not found | SportFo" };
  const description = posting.description?.replace(/\s+/g, " ").slice(0, 160);
  return {
    title: `${posting.title} | SportFo`,
    description,
    openGraph: { title: posting.title, description },
    robots: posting.status === "published" ? undefined : { index: false },
  };
}

export default async function Page({ params }: PageProps<"/jobs/[slug]">) {
  return <PostingPage kind="job" slug={(await params).slug} />;
}
