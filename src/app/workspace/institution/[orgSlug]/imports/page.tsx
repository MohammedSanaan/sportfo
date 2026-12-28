import type { Metadata } from "next";
import Link from "next/link";
import { FileSpreadsheet } from "lucide-react";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { RowAction } from "@/features/institution/components/InstitutionForms";
import { requireInstitution } from "@/features/institution/context";
import type { RowProblem } from "@/features/institution/roster";
import { getServerTranslations } from "@/i18n/server";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDateTime } from "@/lib/format-date";

export const metadata: Metadata = { title: "Import history | SportFo" };
const PAGE_SIZE = 20;

export default async function ImportsPage({ params, searchParams }: PageProps<"/workspace/institution/[orgSlug]/imports">) {
  const [{ orgSlug }, query] = await Promise.all([params, searchParams]);
  const [{ supabase, org, isManager, base }, { t, locale }] = await Promise.all([requireInstitution(orgSlug), getServerTranslations()]);
  const page = Math.max(1, Math.min(10_000, Number.parseInt(String(query.page ?? ""), 10) || 1));
  // One extra row says whether there is a next page, without a range error past the end.
  const { data, error } = await supabase.from("member_imports").select("*").eq("org_id", org.id).order("created_at", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  if (error) throw new Error(`member_imports read failed: ${error.message}`);
  const imports = data.slice(0, PAGE_SIZE);
  const cards = await getMemberCards(supabase, imports.flatMap((row) => [row.imported_by, row.rolled_back_by]));
  const nameOf = (id: string | null) => (id && cards.get(id)?.displayName) || t("institutionModule.imports.someone");

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-ink-600">{t("institutionModule.imports.description")}</p>
        <Link href={`${base}/import`} className={buttonClass()}>{t("institutionModule.members.import")}</Link>
      </div>
      {imports.length === 0 ? <EmptyState icon={FileSpreadsheet} title={t("institutionModule.imports.empty")} description={t("institutionModule.imports.emptyDescription")} /> : (
        <Panel>
          <ul className="divide-y divide-border-default">
            {imports.map((row) => {
              const issues = row.issues as unknown as Array<{ row: number; codes: RowProblem[] }>;
              const isUndone = row.status === "rolled_back";
              return (
                <li key={row.id} className="py-5 text-sm first:pt-0 last:pb-0">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold break-all text-ink-900">{row.file_name}</p>
                      <p className="mt-1 text-ink-600">{t("institutionModule.imports.by", { name: nameOf(row.imported_by), date: formatDateTime(row.created_at, locale), cohort: row.cohort_name })}</p>
                      <p className="mt-0.5 text-ink-600">{t("institutionModule.imports.counts", { imported: row.imported_rows, total: row.total_rows, duplicates: row.duplicate_rows, invalid: row.invalid_rows })}</p>
                      {isUndone && <p className="mt-0.5 text-ink-600">{t("institutionModule.imports.undoneBy", { name: nameOf(row.rolled_back_by), date: formatDateTime(row.rolled_back_at, locale) })}</p>}
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusPill status={row.status} tone={isUndone ? "neutral" : "success"} label={t(isUndone ? "institutionModule.imports.undoneLabel" : "institutionModule.imports.done")} />
                      {isManager && !isUndone && <RowAction action="rollback" fields={{ id: row.id }} confirm={t("institutionModule.imports.undoConfirm")}>{t("institutionModule.imports.undo")}</RowAction>}
                    </div>
                  </div>
                  <details className="mt-2">
                    <summary className="flex min-h-11 w-fit cursor-pointer items-center font-medium text-brand-700">{t("institutionModule.member.details")}</summary>
                    <p className="text-ink-500">{t("institutionModule.imports.fingerprint")}</p>
                    <p className="font-mono text-xs break-all text-ink-700">{row.file_sha256}</p>
                    {issues.length > 0 && (
                      <>
                        <p className="mt-3 text-ink-500">{t("institutionModule.imports.issues")}</p>
                        <ul className="mt-1 max-h-60 overflow-y-auto text-ink-700">
                          {issues.map((issue) => <li key={issue.row}>{t("institutionModule.import.row", { row: issue.row })}: {issue.codes.map((code) => t(`institutionModule.problems.${code}`)).join(". ")}</li>)}
                        </ul>
                      </>
                    )}
                  </details>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
      {(page > 1 || data.length > PAGE_SIZE) && (
        <nav aria-label={t("institutionModule.members.pagination")} className="flex justify-between">
          {page > 1 ? <Link href={`${base}/imports?page=${page - 1}`} className={buttonClass("secondary")}>{t("workspace.previous")}</Link> : <span />}
          {data.length > PAGE_SIZE && <Link href={`${base}/imports?page=${page + 1}`} className={buttonClass("secondary")}>{t("workspace.next")}</Link>}
        </nav>
      )}
    </>
  );
}
