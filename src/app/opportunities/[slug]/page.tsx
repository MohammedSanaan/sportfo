import type { Metadata } from "next";
import { PostingPage } from "@/features/opportunities/components/PostingPage";
import { getPosting } from "@/features/opportunities/queries";

export async function generateMetadata({ params }: PageProps<"/opportunities/[slug]">): Promise<Metadata> {
  const posting = await getPosting("opportunity", (await params).slug);
  if (!posting) return { title: "Not found | SportFo" };
  const description = posting.description?.replace(/\s+/g, " ").slice(0, 160);
  return {
    title: `${posting.title} | SportFo`,
    description,
    openGraph: { title: posting.title, description },
    robots: posting.status === "published" ? undefined : { index: false },
  };
}

export default async function Page({ params }: PageProps<"/opportunities/[slug]">) {
  return <PostingPage kind="opportunity" slug={(await params).slug} />;
}
