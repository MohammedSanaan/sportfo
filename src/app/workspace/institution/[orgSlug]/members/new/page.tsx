import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/workspace/PageHeader";
import { MemberForm } from "@/features/institution/components/InstitutionForms";
import { requireInstitution } from "@/features/institution/context";
import { getCohorts } from "@/features/institution/queries";
import { getServerTranslations } from "@/i18n/server";

export const metadata: Metadata = { title: "Register someone | SportFo" };

export default async function NewMemberPage({ params }: PageProps<"/workspace/institution/[orgSlug]/members/new">) {
  const { orgSlug } = await params;
  const [{ supabase, org, base }, { t }] = await Promise.all([requireInstitution(orgSlug), getServerTranslations()]);
  const cohorts = (await getCohorts(supabase, org.id)).filter((item) => !item.archived);
  // The roster explains what to do when there is no cohort to add to.
  if (cohorts.length === 0) redirect(base);
  return (
    <>
      <PageHeader title={t("institutionModule.form.newTitle")} description={t("institutionModule.form.newDescription")} back={{ href: base, label: t("institutionModule.tabs.members") }} />
      <MemberForm orgSlug={org.slug} cohorts={cohorts.map((item) => ({ value: item.cohort_id, label: item.name }))} />
    </>
  );
}
