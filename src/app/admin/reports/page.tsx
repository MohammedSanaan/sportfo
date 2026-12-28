import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Flag } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { StatusPill } from "@/components/workspace/StatusPill";
import { TabLinks } from "@/components/workspace/TabLinks";
import { LoadError } from "@/features/admin-console/components/Facts";
import { FilterBar } from "@/features/admin-console/components/FilterBar";
import { NoAccess } from "@/features/admin-console/components/NoAccess";
import { Pagination } from "@/features/admin-console/components/Pagination";
import { durationText } from "@/features/admin-console/format";
import { requireStaff } from "@/features/admin-console/guard";
import { getOperations } from "@/features/admin-console/operations";
import { buildHref, oneOf, pageNumber, PAGE_SIZE } from "@/features/admin-console/query";
import { hoursSince } from "@/features/verification/claims";
import { getServerTranslations } from "@/i18n/server";

export const metadata: Metadata = { title: "Reports | SportFo" };

const VIEWS = ["open", "mine", "actioned", "dismissed"] as const;
const CATEGORIES = ["safeguarding", "abuse", "impersonation", "misinformation", "spam", "fraud", "other"];

export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  const [{ user, supabase, allowed }, params, { t }] = await Promise.all([requireStaff("/admin/reports", "moderator"), searchParams, getServerTranslations()]);
  if (!allowed) return <NoAccess />;
  const view = oneOf(params.view, VIEWS, "open");
  const category = oneOf(params.category, CATEGORIES, "");
  const page = pageNumber(params.page);
  const isQueue = view === "open" || view === "mine";
  let query = supabase.from("content_reports").select("id, entity_type, category, details, priority, status, assigned_to, created_at, resolution", { count: "exact" });
  query = isQueue ? query.in("status", ["open", "investigating"]) : query.eq("status", view);
  if (view === "mine") query = query.eq("assigned_to", user.id);
  if (category) query = query.eq("category", category);
  query = isQueue
    ? query.order("is_safeguarding", { ascending: false }).order("priority", { ascending: false }).order("created_at")
    : query.order("resolved_at", { ascending: false });
  const [{ data, count, error }, operations] = await Promise.all([query.order("id").range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1), getOperations(supabase)]);
  if (error) console.error("reports failed:", error);
  const reports = data ?? [];
  const text = (key: string) => t(`adminModule.reports.${key}`);

  return (
    <>
      <PageHeader title={text("title")} description={text("description")} />
      <TabLinks
        label={text("tabs.label")}
        tabs={VIEWS.map((value) => ({ href: buildHref("/admin/reports", { view: value === "open" ? undefined : value, category }), label: text(`tabs.${value}`), active: view === value, count: value === "open" ? operations?.reports?.open : undefined }))}
      />
      <FilterBar
        path="/admin/reports" hidden={{ view: view === "open" ? "" : view }} filtered={category !== ""}
        selects={[{ name: "category", label: text("category"), value: category, options: [{ value: "", label: t("adminModule.any") }, ...CATEGORIES.map((value) => ({ value, label: t(`workspace.report.categories.${value}`) }))] }]}
      />
      {error ? <LoadError message={t("adminModule.loadError")} /> : reports.length === 0 ? (
        <EmptyState icon={Flag} title={text("empty")} description={view === "open" ? text("emptyHint") : undefined} />
      ) : (
        <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
          {reports.map((report) => {
            const hours = hoursSince(report.created_at);
            return (
              <li key={report.id}>
                <Link href={`/admin/reports/${report.id}`} className="flex items-center gap-4 px-5 py-4 hover:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600">
                  <div className="grid min-w-0 flex-1 gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold text-ink-900">{t(`workspace.report.categories.${report.category}`)}</p>
                      <p className="mt-1 truncate text-sm text-ink-500">{text(`about.${report.entity_type}`)}{(report.resolution ?? report.details) && <> · {report.resolution ?? report.details}</>}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 md:justify-end">
                      {isQueue && <span className="text-sm text-ink-600 tabular-nums">{t("adminModule.waited", { duration: durationText(hours, t) })}</span>}
                      {isQueue && report.priority === "urgent" && (
                        <StatusPill status="urgent" tone="danger" label={hours > (operations?.sla.urgent_report_hours ?? 24) ? t("adminModule.overdue") : text("urgent")} />
                      )}
                      <StatusPill status={report.status} label={t(`workspace.status.${report.status}`)} />
                    </div>
                  </div>
                  <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-ink-400" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} total={count ?? 0} path="/admin/reports" params={{ view: view === "open" ? undefined : view, category }} />
    </>
  );
}
