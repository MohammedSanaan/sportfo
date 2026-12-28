import type { Metadata } from "next";
import { Download, ScrollText } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { buttonClass } from "@/components/workspace/button-class";
import { AUDIT_FILTERS, auditFilters, type AuditRow } from "@/features/admin-console/audit";
import { LoadError } from "@/features/admin-console/components/Facts";
import { FilterBar, FilterInput } from "@/features/admin-console/components/FilterBar";
import { NoAccess } from "@/features/admin-console/components/NoAccess";
import { Pagination } from "@/features/admin-console/components/Pagination";
import { labelOr } from "@/features/admin-console/format";
import { requireStaff } from "@/features/admin-console/guard";
import { pageNumber } from "@/features/admin-console/query";
import { getServerTranslations } from "@/i18n/server";
import { formatDateTime } from "@/lib/format-date";

export const metadata: Metadata = { title: "Audit log | SportFo" };

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  const [{ supabase, allowed }, params, { t, locale }] = await Promise.all([requireStaff("/admin/audit", "admin"), searchParams, getServerTranslations()]);
  if (!allowed) return <NoAccess />;
  const filters = auditFilters((name) => params[name]);
  const page = pageNumber(params.page);
  const { data, error } = await supabase.rpc("admin_search_audit", { p_filters: { ...filters }, p_page: page });
  if (error) console.error("admin_search_audit failed:", error);
  const result = (data ?? { total: 0, rows: [], areas: [] }) as unknown as { total: number; rows: AuditRow[]; areas: string[] };
  const text = (key: string, vars?: Record<string, number>) => t(`adminModule.audit.${key}`, vars);

  return (
    <>
      <PageHeader
        title={text("title")} description={text("description")}
        actions={
          <form method="post" action="/admin/audit/export">
            {AUDIT_FILTERS.map((name) => <input key={name} type="hidden" name={name} value={filters[name]} />)}
            <button className={buttonClass("secondary")} title={text("exportNote")}><Download aria-hidden className="h-4 w-4" />{text("export")}</button>
          </form>
        }
      />
      {params.export === "failed" && <LoadError message={text("exportFailed")} />}
      <FilterBar
        path="/admin/audit" filtered={AUDIT_FILTERS.some((name) => filters[name] !== "")}
        selects={[{ name: "area", label: text("area"), value: filters.area, options: [{ value: "", label: t("adminModule.any") }, ...result.areas.map((area) => ({ value: area, label: labelOr(t, "", area) }))] }]}
      >
        <FilterInput name="q" label={text("search")} value={filters.q} placeholder={text("searchHint")} className="sm:w-60" />
        <FilterInput name="actor" label={text("actor")} value={filters.actor} placeholder={text("actorHint")} className="sm:w-36" />
        <FilterInput name="from" type="date" label={text("from")} value={filters.from} />
        <FilterInput name="to" type="date" label={text("to")} value={filters.to} />
      </FilterBar>
      {error ? <LoadError message={t("adminModule.loadError")} /> : result.rows.length === 0 ? <EmptyState icon={ScrollText} title={text("empty")} description={text("emptyHint")} /> : (
        <div>
          <p className="mb-3 text-sm text-ink-500">{result.total === 1 ? text("oneResult") : text("results", { count: result.total })}. {text("exportNote")}</p>
          <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
            {result.rows.map((row) => (
              <li key={row.id} className="px-5 py-3.5">
                <div className="flex flex-col gap-x-6 gap-y-0.5 sm:flex-row sm:items-baseline sm:justify-between">
                  <p className="min-w-0 text-sm font-semibold break-words text-ink-900">{labelOr(t, "", row.action)}</p>
                  <time dateTime={row.created_at} className="shrink-0 text-sm text-ink-500 tabular-nums">{formatDateTime(row.created_at, locale)}</time>
                </div>
                <p className="mt-0.5 text-sm text-ink-500">
                  {[row.actor_name, row.actor_sportfo_id].filter(Boolean).join(", ") || text("system")}{row.organisation && <> · {row.organisation}</>}
                </p>
                {row.reason && <p className="mt-1.5 max-w-prose text-sm break-words text-ink-700">{row.reason}</p>}
                <details className="mt-1">
                  <summary className="w-fit cursor-pointer rounded py-1 text-sm font-medium text-brand-700 hover:underline">{text("more")}</summary>
                  <div className="mt-1 rounded-xl bg-surface-muted px-4 py-3 text-xs leading-relaxed break-all text-ink-700">
                    <p>{text("record")}: {row.entity_type}{row.entity_id && ` ${row.entity_id}`}</p>
                    {Object.keys(row.metadata).length > 0 && <pre className="mt-1.5 font-mono whitespace-pre-wrap">{JSON.stringify(row.metadata, null, 2)}</pre>}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Pagination page={page} total={result.total} path="/admin/audit" params={filters} />
    </>
  );
}
