import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Inbox } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { StatusPill } from "@/components/workspace/StatusPill";
import { TabLinks } from "@/components/workspace/TabLinks";
import { buttonClass } from "@/components/workspace/button-class";
import { requireOrg } from "@/features/organisations/get-org";
import { Pagination, pageNumber } from "@/features/services/components/Pagination";
import { isUuid } from "@/features/services/options";
import { ProgrammeDetails } from "@/features/support/components/ProgrammeDetails";
import { ProgrammeStatus } from "@/features/support/components/ProgrammeStatus";
import { applicationStatus } from "@/features/support/labels";
import { getServerTranslations } from "@/i18n/server";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate } from "@/lib/format-date";
import { formatInr } from "@/lib/format-inr";

export const metadata: Metadata = { title: "Support programme | SportFo" };

const PAGE_SIZE = 20;
const GROUPS: Record<string, string[]> = {
  waiting: ["submitted", "under_review", "clarification"],
  supported: ["committed", "received", "allocated", "utilised"],
  closed: ["declined", "withdrawn", "cancelled"],
};

export default async function ManageProgrammePage({ params, searchParams }: PageProps<"/workspace/organisations/[orgSlug]/support/[programmeId]">) {
  const { orgSlug, programmeId } = await params;
  const { org, supabase } = await requireOrg(orgSlug, ["owner", "admin"]);
  if (!isUuid(programmeId)) notFound();
  const { data: programme, error } = await supabase.from("support_programmes").select("*").eq("id", programmeId).eq("org_id", org.id).maybeSingle();
  if (error) throw new Error(`Loading programme failed: ${error.message}`);
  if (!programme) notFound();
  const { t, locale } = await getServerTranslations();
  const query = await searchParams;
  const tab = typeof query.tab === "string" && (query.tab in GROUPS || query.tab === "details") ? query.tab : "waiting";
  const page = pageNumber(query.page);
  const base = `/workspace/organisations/${orgSlug}/support/${programmeId}`;

  const { data: all, error: totalsError } = await supabase.from("support_applications").select("status, committed_inr").eq("programme_id", programmeId).limit(5000);
  if (totalsError) console.error("Loading programme totals failed:", totalsError);
  const committed = (all ?? []).reduce((sum, row) => sum + row.committed_inr, 0);
  const count = (group: string) => (all ?? []).filter((row) => GROUPS[group].includes(row.status)).length;
  // First come, first shown: nothing about an applicant changes the order.
  const { data: applications, error: listError } = tab === "details" ? { data: [], error: null } : await supabase.from("support_applications")
    .select("id, applicant_id, need_title, need_category, amount_requested_inr, committed_inr, status, created_at")
    .eq("programme_id", programmeId).in("status", GROUPS[tab]).order("created_at").range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (listError) console.error("Loading applications failed:", listError);
  const cards = await getMemberCards(supabase, (applications ?? []).map((row) => row.applicant_id));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={programme.title} back={{ href: `/workspace/organisations/${orgSlug}/support`, label: t("supportModule.manage.title") }}
        actions={(
          <>
            <Link href={`${base}/impact`} className={buttonClass("secondary")}>{t("supportModule.impact.title")}</Link>
            {!["in_review", "archived"].includes(programme.status) && <Link href={`${base}/edit`} className={buttonClass("secondary")}>{t("supportModule.manage.edit")}</Link>}
            <ProgrammeStatus id={programme.id} status={programme.status} />
          </>
        )} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-600">
        <StatusPill status={programme.status} label={t(`workspace.status.${programme.status}`)} />
        <span className="tabular-nums">{t("supportModule.manage.committedOf", { committed: formatInr(committed), budget: formatInr(programme.budget_inr) })}</span>
        <span className="tabular-nums">{t("supportModule.manage.left", { amount: formatInr(programme.budget_inr - committed) })}</span>
      </div>
      {programme.review_note && ["rejected", "archived"].includes(programme.status) && <p className="rounded-xl bg-surface px-4 py-3 text-sm text-ink-700">{t("servicesModule.listings.reviewNote", { note: programme.review_note })}</p>}
      <TabLinks label={t("supportModule.manage.tabs")} tabs={[...Object.keys(GROUPS), "details"].map((key) => ({
        href: key === "waiting" ? base : `${base}?tab=${key}`, label: t(`supportModule.manage.${key}Tab`), active: key === tab, count: key === "details" ? undefined : count(key),
      }))} />
      {tab === "details" ? <ProgrammeDetails programme={programme} />
        : !applications?.length ? <EmptyState icon={Inbox} title={t(listError ? "servicesModule.loadError" : `supportModule.manage.${tab}Empty`)} />
        : (
          <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
            {applications.map((row) => (
              <li key={row.id} className="relative flex flex-col gap-2 px-5 py-4 hover:bg-surface-muted sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
                <div className="min-w-0">
                  <Link href={`/workspace/support/applications/${row.id}`} className="font-semibold break-words text-ink-900 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand-500 focus-visible:after:ring-inset">{cards.get(row.applicant_id)?.displayName ?? t("supportModule.sides.applicant")}</Link>
                  <p className="mt-0.5 text-sm text-ink-600">{row.need_title}</p>
                  <p className="mt-0.5 text-sm text-ink-500 tabular-nums">{t(`supportModule.needs.${row.need_category}`)} · {row.committed_inr > 0 ? t("supportModule.page.committed", { amount: formatInr(row.committed_inr) }) : t("supportModule.page.asked", { amount: formatInr(row.amount_requested_inr), date: formatDate(row.created_at, locale) })}</p>
                </div>
                <StatusPill {...applicationStatus(t, row.status)} />
              </li>
            ))}
          </ul>
        )}
      {tab !== "details" && <Pagination page={page} total={count(tab)} pageSize={PAGE_SIZE} path={base} params={{ tab }} />}
    </div>
  );
}
