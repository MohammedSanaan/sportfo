import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { requireOrg } from "@/features/organisations/get-org";
import { effectiveVerification } from "@/features/organisations/verification";
import { ProgrammeForm } from "@/features/support/components/ProgrammeForm";
import { getServerTranslations } from "@/i18n/server";
import { todayInIndia } from "@/lib/format-date";

export const metadata: Metadata = { title: "New support programme | SportFo" };

export default async function NewProgrammePage({ params }: PageProps<"/workspace/organisations/[orgSlug]/support/new">) {
  const { orgSlug } = await params;
  const { org } = await requireOrg(orgSlug, ["owner", "admin"]);
  const list = `/workspace/organisations/${orgSlug}/support`;
  // The list explains that verification is needed first.
  if (effectiveVerification(org, todayInIndia()) !== "verified") redirect(list);
  const { t } = await getServerTranslations();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("supportModule.manage.new")} back={{ href: list, label: t("supportModule.manage.title") }} />
      <ProgrammeForm orgId={org.id} orgSlug={orgSlug} today={todayInIndia()} />
    </div>
  );
}
