import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Search, UsersRound } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { requireInstitution } from "@/features/institution/context";
import { getCohorts, ROSTER_STATUSES, STATUS_TONES, type RosterMember } from "@/features/institution/queries";
import { getServerTranslations } from "@/i18n/server";
import { formatDate } from "@/lib/format-date";

export const metadata: Metadata = { title: "Roster | SportFo" };
const PAGE_SIZE = 20;
const selectClass = "h-12 w-full rounded-xl border border-border-default bg-surface px-3.5 text-sm text-ink-900 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none";

export default async function RosterPage({ params, searchParams }: PageProps<"/workspace/institution/[orgSlug]">) {
  const [{ orgSlug }, query] = await Promise.all([params, searchParams]);
  const [{ supabase, org, isManager, base }, { t, locale }] = await Promise.all([requireInstitution(orgSlug), getServerTranslations()]);
  const one = (key: string) => (typeof query[key] === "string" ? query[key].trim() : "");
  const cohorts = await getCohorts(supabase, org.id);
  if (cohorts.length === 0) {
    const key = isManager ? "noCohort" : "notAssigned";
    return <EmptyState icon={UsersRound} title={t(`institutionModule.members.${key}Title`)} description={t(`institutionModule.members.${key}Description`)}
      action={isManager ? <Link href={`${base}/cohorts`} className={buttonClass()}>{t("institutionModule.members.noCohortAction")}</Link> : undefined} />;
  }
  const cohort = cohorts.find((item) => item.cohort_id === one("cohort"))?.cohort_id ?? "";
  const status = ROSTER_STATUSES.find((item) => item === one("status")) ?? "";
  const search = one("q").slice(0, 80);
  const page = Math.max(1, Math.min(10_000, Number.parseInt(one("page"), 10) || 1));
  const { data, error } = await supabase.rpc("get_institution_roster", { p_org: org.id, p_cohort: cohort || undefined, p_status: status || undefined, p_query: search || undefined, p_page: page });
  if (error) throw new Error(`get_institution_roster failed: ${error.message}`);
  const { rows, total } = data as unknown as { rows: RosterMember[]; total: number };
  const isFiltered = Boolean(cohort || status || search);
  const hrefFor = (next: number) => `${base}?${new URLSearchParams(Object.entries({ q: search, cohort, status, page: next > 1 ? String(next) : "" }).filter(([, value]) => value))}`;
  const nameOf = new Map(cohorts.map((item) => [item.cohort_id, item.name]));
  const pages = Math.ceil(total / PAGE_SIZE);

  return (
    <>
      <div className="flex flex-wrap gap-2.5">
        <Link href={`${base}/import`} className={buttonClass()}>{t("institutionModule.members.import")}</Link>
        <Link href={`${base}/members/new`} className={buttonClass("secondary")}>{t("institutionModule.members.add")}</Link>
        {/* A plain link: this downloads a file and must never be prefetched. */}
        {isManager && total > 0 && <a href={`${base}/export${cohort ? `?cohort=${cohort}` : ""}`} title={t("institutionModule.members.exportNote")} className={buttonClass("quiet")}>{t("institutionModule.members.export")}</a>}
      </div>
      <form className="grid items-end gap-4 sm:grid-cols-[2fr_1fr_1fr_auto]">
        <Input id="roster-q" name="q" type="search" defaultValue={search} label={t("institutionModule.members.search")} />
        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-800">
          {t("institutionModule.members.cohort")}
          <select name="cohort" defaultValue={cohort} className={selectClass}>
            <option value="">{t("institutionModule.members.allCohorts")}</option>
            {cohorts.map((item) => <option key={item.cohort_id} value={item.cohort_id}>{item.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-800">
          {t("institutionModule.members.status")}
          <select name="status" defaultValue={status} className={selectClass}>
            <option value="">{t("institutionModule.members.allStatuses")}</option>
            {ROSTER_STATUSES.map((item) => <option key={item} value={item}>{t(`institutionModule.status.${item}`)}</option>)}
          </select>
        </label>
        <button type="submit" className={buttonClass("secondary", "min-h-12")}><Search aria-hidden className="h-4 w-4" />{t("workspace.search")}</button>
      </form>
      {rows.length === 0 ? (
        <EmptyState icon={UsersRound} title={t(isFiltered ? "institutionModule.members.noMatch" : "institutionModule.members.empty")} description={t(isFiltered ? "institutionModule.members.noMatchDescription" : "institutionModule.members.emptyDescription")}
          action={isFiltered ? <Link href={base} className={buttonClass("secondary")}>{t("workspace.clearFilters")}</Link> : undefined} />
      ) : (
        <Panel title={total === 1 ? t("institutionModule.members.foundOne") : t("institutionModule.members.found", { count: total })}>
          <ul className="-mx-2 divide-y divide-border-default">
            {rows.map((row) => (
              <li key={row.id}>
                <Link href={`${base}/members/${row.id}`} className="flex min-h-16 items-center gap-4 rounded-xl px-2 py-3 hover:bg-surface-muted">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold break-words text-ink-900">{row.full_name}</p>
                    <p className="mt-0.5 text-sm text-ink-500">
                      {[nameOf.get(row.cohort_id), formatDate(row.date_of_birth, locale), row.is_minor && t("institutionModule.members.under18"), row.roll_number && t("institutionModule.members.roll", { number: row.roll_number })].filter(Boolean).join(", ")}
                    </p>
                  </div>
                  <StatusPill status={row.status} tone={STATUS_TONES[row.status]} label={t(`institutionModule.status.${row.status}`)} />
                  <ChevronRight aria-hidden className="hidden h-4 w-4 shrink-0 text-ink-400 sm:block" />
                </Link>
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <nav aria-label={t("institutionModule.members.pagination")} className="mt-5 flex items-center justify-between gap-3 text-sm text-ink-600">
              {page > 1 ? <Link href={hrefFor(page - 1)} className={buttonClass("secondary")}>{t("workspace.previous")}</Link> : <span />}
              <span>{t("workspace.pageOf", { page, total: pages })}</span>
              {page < pages ? <Link href={hrefFor(page + 1)} className={buttonClass("secondary")}>{t("workspace.next")}</Link> : <span />}
            </nav>
          )}
        </Panel>
      )}
      <Panel title={t("institutionModule.report.title")}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead><tr className="border-b border-border-default text-ink-500">
              <th scope="col" className="pb-2 font-medium">{t("institutionModule.report.cohort")}</th>
              {(["total", "provisional", "consent_pending", "active"] as const).map((key) => <th key={key} scope="col" className="pb-2 text-right font-medium">{t(`institutionModule.report.${key}`)}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-border-default">
              {cohorts.map((item) => (
                <tr key={item.cohort_id}>
                  <th scope="row" className="py-3 pr-3 font-medium text-ink-900">{item.name}</th>
                  {(["total", "provisional", "consent_pending", "active"] as const).map((key) => <td key={key} className="py-3 text-right text-ink-700 tabular-nums">{item[key]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
