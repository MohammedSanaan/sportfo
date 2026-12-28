import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { buttonClass } from "@/components/workspace/button-class";
import { LoadError } from "@/features/admin-console/components/Facts";
import { FilterBar, FilterInput } from "@/features/admin-console/components/FilterBar";
import { NoAccess } from "@/features/admin-console/components/NoAccess";
import { Pagination } from "@/features/admin-console/components/Pagination";
import { durationText } from "@/features/admin-console/format";
import { requireStaff } from "@/features/admin-console/guard";
import { getOperations } from "@/features/admin-console/operations";
import { dateParam, oneOf, pageNumber, PAGE_SIZE } from "@/features/admin-console/query";
import { registrationLabel } from "@/features/admin-console/registration-label";
import { CategoryBreakdown } from "@/features/admin-dashboard/components/CategoryBreakdown";
import { KpiCards } from "@/features/admin-dashboard/components/KpiCards";
import { RegistrationTrendChart } from "@/features/admin-dashboard/components/RegistrationTrendChart";
import { RegistrationsTable, type AdminRegistrationRow } from "@/features/admin-dashboard/components/RegistrationsTable";
import { getServerTranslations } from "@/i18n/server";
import { DASHBOARD_RANGE_KEYS, resolveDashboardRange, type DashboardRangeKey } from "@/lib/admin/dashboard-range";
import { REGISTRATION_CATEGORIES } from "@/lib/registration/categories";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin overview | SportFo" };

const STATUS_VALUES = ["draft", "submitted", "verified", "rejected"] as const;

const TILE = "flex min-h-28 flex-col justify-between gap-3 rounded-2xl border border-border-default bg-surface px-5 py-4 transition-colors duration-150 hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600";

// Every member of staff sees the queues they work. Registration figures are
// for administrators only: the admin_* RPCs refuse anyone else.
export default async function AdminDashboardPage({ searchParams }: PageProps<"/admin/dashboard">) {
  const [{ supabase, access, allowed }, { t }] = await Promise.all([requireStaff("/admin/dashboard", "any"), getServerTranslations()]);
  if (!allowed) return <NoAccess />;
  const operations = await getOperations(supabase);
  const text = (key: string, vars?: Record<string, string | number>) => t(`adminModule.overview.${key}`, vars);
  const duration = (hours: number | null | undefined) => (hours === null || hours === undefined ? text("noData") : durationText(hours, t));
  const { verification, reviews, reports, sla } = operations ?? {};

  const queues = [
    verification && { href: "/admin/verification", label: text("verification"), count: verification.open, overdue: verification.overdue, parts: { unassigned: verification.unassigned, clarification: verification.clarification } },
    reviews && { href: "/admin/review", label: text("reviews"), count: reviews.pending, overdue: reviews.overdue, parts: {} },
    reports && { href: "/admin/reports", label: text("reports"), count: reports.open, overdue: reports.overdue, parts: { safeguarding: reports.safeguarding } },
  ].filter((queue) => queue !== undefined);
  const turnaround = [
    verification && { label: text("verificationDecided", { count: verification.decided }), median: verification.median_hours, p95: verification.p95_hours, target: (sla?.verification_days ?? 3) * 24 },
    reviews && { label: text("reviewsMedian"), median: reviews.median_hours, p95: undefined, target: (sla?.review_days ?? 2) * 24 },
    reports && { label: text("reportsMedian"), median: reports.median_hours, p95: undefined, target: sla?.urgent_report_hours ?? 24 },
  ].filter((row) => row !== undefined);

  return (
    <>
      <PageHeader title={text("title")} description={text("description")} />
      {!operations && <LoadError message={t("adminModule.loadError")} />}
      {queues.length > 0 ? (
        <>
          <section aria-label={text("queues")} className="grid gap-4 sm:grid-cols-3">
            {queues.map((queue) => {
              const parts = Object.entries(queue.parts).filter(([, count]) => count > 0).map(([key, count]) => text(`parts.${key}`, { count }));
              return (
                <Link key={queue.href} href={queue.href} className={TILE}>
                  <span className="text-sm font-medium text-ink-600">{queue.label}</span>
                  <span>
                    <span className="block text-3xl font-semibold text-ink-900 tabular-nums">{queue.count}</span>
                    <span className="mt-1 block text-sm text-ink-500">
                      {queue.overdue > 0 && <span className="font-medium text-red-700">{text("parts.overdue", { count: queue.overdue })}{parts.length > 0 && ", "}</span>}
                      {parts.join(", ") || (queue.overdue === 0 && queue.count === 0 && text("nothing"))}
                    </span>
                  </span>
                </Link>
              );
            })}
          </section>
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Panel title={text("turnaround")} description={text("turnaroundNote")}>
              <ul className="divide-y divide-border-default">
                {turnaround.map((row) => (
                  <li key={row.label} className="py-3 first:pt-0 last:pb-0">
                    <p className="text-sm font-medium text-ink-900">{row.label}</p>
                    <p className="mt-0.5 text-sm text-ink-500">
                      {text("table.median")}: <span className="text-ink-800">{duration(row.median)}</span>
                      {row.p95 !== undefined && <>. {text("table.p95")}: <span className="text-ink-800">{duration(row.p95)}</span></>}. {text("table.target")}: {durationText(row.target, t)}
                    </p>
                  </li>
                ))}
              </ul>
            </Panel>
            {verification && verification.by_type.length > 0 && (
              <CategoryBreakdown title={text("byType")} emptyLabel={text("nothing")} items={verification.by_type.map((row) => ({ registrationType: row.type, label: t(`verificationModule.types.${row.type}`), count: row.count }))} />
            )}
          </div>
        </>
      ) : operations && (
        <Panel title={t("adminModule.support.title")}>
          <p className="text-sm text-ink-600">{text("supportOnly")}</p>
          <Link href="/admin/support" className={`${buttonClass()} mt-4`}>{text("supportAction")}</Link>
        </Panel>
      )}
      {access.is_admin && <RegistrationAnalytics params={await searchParams} />}
    </>
  );
}

async function RegistrationAnalytics({ params }: { params: Record<string, string | string[] | undefined> }) {
  const [supabase, { t, locale }] = await Promise.all([createClient(), getServerTranslations()]);
  const rangeKey: DashboardRangeKey = oneOf(params.range, DASHBOARD_RANGE_KEYS, "thisMonth");
  const category = oneOf(params.category, REGISTRATION_CATEGORIES.map((each) => each.registrationType), "");
  const status = oneOf(params.status, STATUS_VALUES, "");
  const from = dateParam(params.from);
  const to = dateParam(params.to);
  const page = pageNumber(params.page);
  const range = resolveDashboardRange(rangeKey, from, to);

  // Every count/grouping below happens in Postgres (admin_* RPCs) -- never
  // "fetch everything and count in JS."
  const [kpisResult, trendResult, breakdownResult, listResult] = await Promise.all([
    supabase.rpc("admin_registration_kpis"),
    supabase.rpc("admin_registration_trend", { p_from: range.dateFrom, p_to: range.dateTo }),
    supabase.rpc("admin_category_breakdown", { p_from: range.timestampFrom, p_to: range.timestampTo }),
    supabase.rpc("admin_list_registrations", {
      p_category: category || undefined, p_status: status || undefined, p_from: range.timestampFrom, p_to: range.timestampTo, p_page: page, p_page_size: PAGE_SIZE,
    }),
  ]);
  const error = kpisResult.error ?? trendResult.error ?? breakdownResult.error ?? listResult.error;
  if (error) console.error("registration analytics failed:", error);
  const kpis = (kpisResult.data ?? {}) as { today?: number; week?: number; month?: number; year?: number };
  const trend = (trendResult.data ?? []) as { day: string; registrations: number }[];
  const breakdown = (breakdownResult.data ?? []) as { registration_type: string; registrations: number }[];
  const list = (listResult.data ?? { total: 0, rows: [] }) as unknown as { total: number; rows: AdminRegistrationRow[] };
  const text = (key: string) => t(`adminDashboard.${key}`);
  const ranges: Record<DashboardRangeKey, string> = { today: "today", last7days: "last7Days", thisMonth: "thisMonth", thisYear: "thisYear", custom: "customRange" };

  return (
    <section aria-labelledby="registrations-heading" className="flex flex-col gap-5">
      <div className="mt-4">
        <h2 id="registrations-heading" className="text-xl font-semibold tracking-tight text-ink-900">{t("adminModule.overview.registrations")}</h2>
        <p className="mt-1 text-sm text-ink-500">{t("adminModule.overview.registrationsNote")}</p>
      </div>
      {error ? <LoadError message={t("adminModule.loadError")} /> : (
        <>
          <KpiCards
            today={kpis.today ?? 0} week={kpis.week ?? 0} month={kpis.month ?? 0} year={kpis.year ?? 0}
            labels={{ today: text("kpi.today"), week: text("kpi.week"), month: text("kpi.month"), year: text("kpi.year") }}
          />
          <FilterBar
            path="/admin/dashboard" filtered={rangeKey !== "thisMonth" || category !== "" || status !== ""}
            selects={[
              { name: "range", label: text("filters.timeRange"), value: rangeKey, options: DASHBOARD_RANGE_KEYS.map((value) => ({ value, label: text(`filters.${ranges[value]}`) })) },
              { name: "category", label: text("filters.category"), value: category, options: [{ value: "", label: text("filters.allCategories") }, ...REGISTRATION_CATEGORIES.map((each) => ({ value: each.registrationType, label: registrationLabel(each.registrationType, t) }))] },
              { name: "status", label: text("filters.status"), value: status, options: [{ value: "", label: text("filters.allStatuses") }, ...STATUS_VALUES.map((value) => ({ value, label: text(`status.${value}`) }))] },
            ]}
          >
            {rangeKey === "custom" && (
              <>
                <FilterInput name="from" type="date" label={text("filters.from")} value={from} />
                <FilterInput name="to" type="date" label={text("filters.to")} value={to} />
              </>
            )}
          </FilterBar>
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
            <RegistrationTrendChart
              data={trend} locale={locale} title={text("trend.title")} emptyLabel={text("trend.empty")}
              peakLabel={t("adminModule.overview.peak", { count: Math.max(0, ...trend.map((point) => point.registrations)) })}
            />
            <CategoryBreakdown
              title={text("breakdown.title")} emptyLabel={text("breakdown.empty")}
              items={breakdown.map((item) => ({ registrationType: item.registration_type, label: registrationLabel(item.registration_type, t), count: item.registrations }))}
            />
          </div>
          <RegistrationsTable rows={list.rows} locale={locale} />
          <Pagination
            page={page} total={list.total} path="/admin/dashboard"
            params={{ range: rangeKey === "thisMonth" ? undefined : rangeKey, category, status, from: rangeKey === "custom" ? from : undefined, to: rangeKey === "custom" ? to : undefined }}
          />
        </>
      )}
    </section>
  );
}
