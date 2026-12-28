import type { Metadata } from "next";
import { ApplicantPage } from "@/features/applications/components/ApplicantPage";

export const metadata: Metadata = { title: "Applicant | SportFo" };

export default async function Page({ params }: PageProps<"/workspace/organisations/[orgSlug]/jobs/[postingId]/applicants/[applicationId]">) {
  return <ApplicantPage kind="job" {...await params} />;
}
