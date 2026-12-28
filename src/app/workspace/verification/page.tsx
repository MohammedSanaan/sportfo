import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { TabLinks } from "@/components/workspace/TabLinks";
import { buttonClass } from "@/components/workspace/button-class";
import { Pagination } from "@/features/admin-console/components/Pagination";
import { claimLabelKey, DECIDED_STATUSES, effectiveStatus } from "@/features/verification/claims";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { formatDate, todayInIndia } from "@/lib/format-date";
import { pageNumber, PAGE_SIZE } from "@/features/admin-console/query";

export const metadata: Metadata = { title: "Verification | SportFo" };

const VIEWS: Record<string, string[] | null> = { all: null, reply: ["clarification"], review: ["submitted", "under_review"], decided: DECIDED_STATUSES };

export default async function VerificationPage({ searchParams }: PageProps<"/workspace/verification">) {
  const [{ user, supabase }, params, { t, locale }] = await Promise.all([requireUser("/workspace/verification"), searchParams, getServerTranslations()]);
  const view = typeof params.view === "string" && params.view in VIEWS ? params.view : "all";
  const page = pageNumber(params.page);
  let query = supabase
    .from("verification_requests")
    .select("id, subject_type, subject_id, title, status, decision_reason, expires_at, created_at", { count: "exact" })
    .eq("requester_id", user.id);
  const statuses = VIEWS[view];
  if (statuses) query = query.in("status", statuses);
  const [{ data, count, error }, waiting] = await Promise.all([
    query.order("created_at", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    supabase.from("verification_requests").select("id", { count: "exact", head: true }).eq("requester_id", user.id).eq("status", "clarification"),
  ]);
  if (error) console.error("verification list failed:", error);
  const today = todayInIndia();
  const requests = data ?? [];

  return (
    <>
      <PageHeader
        title={t("verificationModule.title")}
        description={t("verificationModule.description")}
        actions={<Link href="/workspace/verification/new" className={buttonClass()}>{t("verificationModule.start")}</Link>}
      />
      <TabLinks
        label={t("verificationModule.tabs.label")}
        tabs={Object.keys(VIEWS).map((key) => ({
          href: key === "all" ? "/workspace/verification" : `/workspace/verification?view=${key}`,
          label: t(`verificationModule.tabs.${key}`),
          active: view === key,
          count: key === "reply" ? (waiting.count ?? 0) : undefined,
        }))}
      />
      {error ? (
        <p role="alert" className="rounded-2xl bg-red-50 px-5 py-4 text-sm font-medium text-red-700">{t("verificationModule.loadError")}</p>
      ) : requests.length === 0 ? (
        <EmptyState icon={ShieldCheck} title={t("verificationModule.empty.title")} description={t(view === "all" ? "verificationModule.empty.description" : "verificationModule.empty.filtered")} />
      ) : (
        <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
          {requests.map((request) => {
            const status = effectiveStatus(request.status, request.expires_at, today);
            return (
              <li key={request.id}>
                <Link href={`/workspace/verification/${request.id}`} className="flex items-center gap-4 px-5 py-4 hover:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <p className="text-[15px] font-semibold break-words text-ink-900">{request.title}</p>
                      <StatusPill status={status} label={t(`workspace.status.${status}`)} />
                    </div>
                    <p className="mt-1 text-sm text-ink-500">
                      {t(claimLabelKey(request.subject_type, request.subject_id))} · {t("verificationModule.submittedOn", { date: formatDate(request.created_at, locale) })}
                      {status === "verified" && request.expires_at && <> · {t("verificationModule.validUntil", { date: formatDate(request.expires_at, locale) })}</>}
                    </p>
                    {request.decision_reason && ["clarification", "rejected", "revoked"].includes(status) && (
                      <p className="mt-2 line-clamp-2 text-sm text-ink-700">{request.decision_reason}</p>
                    )}
                  </div>
                  <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-ink-400" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} total={count ?? 0} path="/workspace/verification" params={{ view: view === "all" ? undefined : view }} />

      <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
        <Panel title={t("verificationModule.badge.title")}>
          <div className="flex max-w-prose flex-col gap-3 text-sm leading-relaxed text-ink-600">
            <p>{t("verificationModule.badge.one")}</p>
            <p>{t("verificationModule.badge.two")}</p>
            <p>{t("verificationModule.badge.three")}</p>
          </div>
        </Panel>
        <Panel title={t("verificationModule.elsewhere.title")}>
          <ul className="-my-2 divide-y divide-border-default">
            {[["achievements", "/workspace/journey"], ["organisations", "/workspace/organisations"], ["guardian", "/workspace/guardian"]].map(([key, href]) => (
              <li key={key}>
                <Link href={href} className="flex min-h-12 items-center justify-between gap-3 text-sm font-medium text-ink-800 hover:text-brand-700">
                  {t(`verificationModule.elsewhere.${key}`)}<ChevronRight aria-hidden className="h-4 w-4 text-ink-400" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
