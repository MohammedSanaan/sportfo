import type { Metadata } from "next";
import { PolicyPage } from "@/features/legal/PolicyPage";

export const metadata: Metadata = {
  title: "Terms of use | SportFo",
  description: "The rules for using SportFo, in plain words.",
};

export default function Page() {
  return <PolicyPage page="terms" updated="2026-12-27" sections={["about", "account", "conduct", "content", "listings", "checks", "payments", "ending", "liability"]} />;
}
