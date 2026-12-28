import { exportApplications } from "@/features/applications/export";

export async function GET(_request: Request, { params }: RouteContext<"/workspace/organisations/[orgSlug]/jobs/[postingId]/export">) {
  return exportApplications((await params).postingId);
}
