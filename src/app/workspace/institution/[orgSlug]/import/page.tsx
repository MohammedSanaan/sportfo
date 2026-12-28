import type { Metadata } from "next";
import Link from "next/link";
import { UsersRound } from "lucide-react";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { Panel } from "@/components/workspace/Panel";
import { RosterImport } from "@/features/institution/components/RosterImport";
import { requireInstitution } from "@/features/institution/context";
import { getCohorts } from "@/features/institution/queries";
import { getServerTranslations } from "@/i18n/server";

export const metadata: Metadata = { title: "Import a roster | SportFo" };

export default async function ImportPage({ params, searchParams }: PageProps<"/workspace/institution/[orgSlug]/import">) {
  const [{ orgSlug }, { cohort }] = await Promise.all([params, searchParams]);
  const [{ supabase, org, isManager, base }, { t }] = await Promise.all([requireInstitution(orgSlug), getServerTranslations()]);
  const cohorts = (await getCohorts(supabase, org.id)).filter((item) => !item.archived);
  if (cohorts.length === 0) {
    const key = isManager ? "noCohort" : "notAssigned";
    return <EmptyState icon={UsersRound} title={t(`institutionModule.members.${key}Title`)} description={t(`institutionModule.members.${key}Description`)}
      action={isManager ? <Link href={`${base}/cohorts`} className={buttonClass()}>{t("institutionModule.members.noCohortAction")}</Link> : undefined} />;
  }
  return (
    <>
      <Panel title={t("institutionModule.import.title")} description={t("institutionModule.import.description")} action={<a href="/workspace/institution/template" download className={buttonClass("secondary")}>{t("institutionModule.import.template")}</a>}>
        <div className="flex max-w-3xl flex-col gap-2 text-sm leading-relaxed text-ink-600">
          <p>{t("institutionModule.import.columns")}</p>
          <p>{t("institutionModule.import.permission")} {t("institutionModule.import.guardianNote")}</p>
        </div>
      </Panel>
      <RosterImport orgId={org.id} orgSlug={org.slug} cohorts={cohorts.map((item) => ({ value: item.cohort_id, label: item.name }))} defaultCohort={cohorts.find((item) => item.cohort_id === cohort)?.cohort_id} />
    </>
  );
}
