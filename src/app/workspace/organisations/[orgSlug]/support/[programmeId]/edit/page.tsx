import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { requireOrg } from "@/features/organisations/get-org";
import { isUuid } from "@/features/services/options";
import { ProgrammeForm } from "@/features/support/components/ProgrammeForm";
import { getServerTranslations } from "@/i18n/server";
import { todayInIndia } from "@/lib/format-date";

export const metadata: Metadata = { title: "Edit support programme | SportFo" };

export default async function EditProgrammePage({ params }: PageProps<"/workspace/organisations/[orgSlug]/support/[programmeId]/edit">) {
  const { orgSlug, programmeId } = await params;
  const { org, supabase } = await requireOrg(orgSlug, ["owner", "admin"]);
  if (!isUuid(programmeId)) notFound();
  const { data: programme, error } = await supabase.from("support_programmes").select("*").eq("id", programmeId).eq("org_id", org.id).maybeSingle();
  if (error) throw new Error(`Loading programme failed: ${error.message}`);
  if (!programme) notFound();
  const back = `/workspace/organisations/${orgSlug}/support/${programmeId}`;
  if (["in_review", "archived"].includes(programme.status)) redirect(back);
  const { t } = await getServerTranslations();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("supportModule.form.edit")} back={{ href: back, label: programme.title }} />
      <ProgrammeForm orgId={org.id} orgSlug={orgSlug} today={todayInIndia()} programme={programme} />
    </div>
  );
}
