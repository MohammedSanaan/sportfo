import type { Metadata } from "next";
import { PolicyPage } from "@/features/legal/PolicyPage";

export const metadata: Metadata = {
  title: "Privacy notice | SportFo",
  description: "What SportFo keeps about you, why, who can see it and what you can do about it.",
};

export default function Page() {
  return <PolicyPage page="privacy" updated="2026-12-27" sections={["who", "collect", "why", "juniors", "share", "cookies", "keep", "rights", "security"]} />;
}
