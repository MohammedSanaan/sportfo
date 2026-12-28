import type { Metadata } from "next";
import { UsersRound } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { AssignStaffDialog, ClaimCodesDialog, CohortDialog, RowAction } from "@/features/institution/components/InstitutionForms";
import { requireInstitution } from "@/features/institution/context";
import { getCohorts } from "@/features/institution/queries";
import { getServerTranslations } from "@/i18n/server";
import { getMemberCards } from "@/lib/access/member-cards";

export const metadata: Metadata = { title: "Cohorts | SportFo" };

export default async function CohortsPage({ params }: PageProps<"/workspace/institution/[orgSlug]/cohorts">) {
  const { orgSlug } = await params;
  const [{ supabase, org, isManager, base }, { t }] = await Promise.all([requireInstitution(orgSlug), getServerTranslations()]);
  const cohorts = await getCohorts(supabase, org.id);
  const [assignments, staff] = await Promise.all([
    supabase.from("org_cohort_staff").select("cohort_id, user_id").in("cohort_id", cohorts.map((item) => item.cohort_id)),
    supabase.from("organisation_members").select("user_id").eq("org_id", org.id).eq("status", "active").in("role", ["staff", "coach"]),
  ]);
  if (assignments.error || staff.error) throw new Error(`Cohort staff read failed: ${(assignments.error ?? staff.error)?.message}`);
  const cards = await getMemberCards(supabase, [...assignments.data, ...staff.data].map((row) => row.user_id));
  const nameOf = (id: string) => cards.get(id)?.displayName ?? t("institutionModule.imports.someone");

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-xl text-sm leading-relaxed text-ink-600">{t("institutionModule.cohorts.description")}</p>
        {isManager && <CohortDialog orgId={org.id} />}
      </div>
      {cohorts.length === 0 && <EmptyState icon={UsersRound} title={t(isManager ? "institutionModule.cohorts.empty" : "institutionModule.members.notAssignedTitle")} description={t(isManager ? "institutionModule.cohorts.emptyDescription" : "institutionModule.members.notAssignedDescription")} />}
      {cohorts.map((cohort) => {
        const assigned = assignments.data.filter((row) => row.cohort_id === cohort.cohort_id).map((row) => row.user_id);
        return (
          <Panel key={cohort.cohort_id} title={cohort.name} description={[cohort.season, cohort.total === 1 ? t("institutionModule.members.foundOne") : t("institutionModule.cohorts.people", { count: cohort.total })].filter(Boolean).join(", ")}
            action={cohort.archived ? <StatusPill status="archived" label={t("institutionModule.cohorts.archived")} /> : isManager ? <AssignStaffDialog cohortId={cohort.cohort_id} options={staff.data.filter((row) => !assigned.includes(row.user_id)).map((row) => ({ value: row.user_id, label: nameOf(row.user_id) }))} /> : undefined}>
            <h3 className="text-sm font-semibold text-ink-900">{t("institutionModule.cohorts.staff")}</h3>
            {assigned.length === 0 ? <p className="mt-1.5 text-sm text-ink-500">{t("institutionModule.cohorts.noStaff")}</p> : (
              <ul className="mt-1 divide-y divide-border-default">
                {assigned.map((id) => (
                  <li key={id} className="flex min-h-14 items-center justify-between gap-3 text-sm text-ink-800">
                    {nameOf(id)}
                    {isManager && <RowAction action="cohortStaff" variant="quiet" fields={{ id: cohort.cohort_id, userId: id, assigned: "false" }} confirm={t("institutionModule.cohorts.removeConfirm")}>{t("institutionModule.cohorts.remove", { name: nameOf(id) })}</RowAction>}
                  </li>
                ))}
              </ul>
            )}
            {isManager && (
              <div className="mt-4 flex flex-wrap gap-1 border-t border-border-default pt-3">
                <CohortDialog orgId={org.id} cohort={{ id: cohort.cohort_id, name: cohort.name, season: cohort.season }} />
                {cohort.provisional > 0 && !cohort.archived && <ClaimCodesDialog action={`${base}/codes?cohort=${cohort.cohort_id}`} cohortName={cohort.name} />}
                <RowAction action="archiveCohort" variant="quiet" fields={{ id: cohort.cohort_id, archived: String(!cohort.archived) }} confirm={cohort.archived ? undefined : t("institutionModule.cohorts.archiveConfirm")}>{t(cohort.archived ? "institutionModule.cohorts.restore" : "institutionModule.cohorts.archive")}</RowAction>
              </div>
            )}
          </Panel>
        );
      })}
    </>
  );
}
