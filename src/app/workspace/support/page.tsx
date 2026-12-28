import type { Metadata } from "next";
import Link from "next/link";
import { HandCoins } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { StatusPill } from "@/components/workspace/StatusPill";
import { TabLinks } from "@/components/workspace/TabLinks";
import { buttonClass } from "@/components/workspace/button-class";
import { Pagination, pageNumber } from "@/features/services/components/Pagination";
import { MatchReasons, type MatchReason } from "@/features/support/components/MatchReasons";
import { applicationStatus } from "@/features/support/labels";
import { getChildren } from "@/features/support/people";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { cn } from "@/lib/cn";
import { formatDate, todayInIndia } from "@/lib/format-date";
import { formatInr } from "@/lib/format-inr";

export const metadata: Metadata = { title: "Sponsorship | SportFo" };

const PAGE_SIZE = 20;
const LIST = "divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface";

export default async function SupportPage({ searchParams }: PageProps<"/workspace/support">) {
  const { user, supabase } = await requireUser("/workspace/support");
  const params = await searchParams;
  const { t } = await getServerTranslations();
  const tab = params.tab === "applications" ? "applications" : "programmes";
  const children = await getChildren(supabase, user.id);
  const child = children.find((item) => item.userId === params.for);
  const page = pageNumber(params.page);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t("supportModule.page.title")} description={t("supportModule.page.description")}
        actions={<Link href="/workspace/goals" className={buttonClass("secondary")}>{t("supportModule.page.needs")}</Link>} />
      <TabLinks label={t("supportModule.page.tabs")} tabs={[
        { href: "/workspace/support", label: t("supportModule.page.programmes"), active: tab === "programmes" },
        { href: "/workspace/support?tab=applications", label: t("supportModule.page.applications"), active: tab === "applications" },
      ]} />
      {tab === "programmes" ? (
        <>
          {children.length > 0 && (
            <nav aria-label={t("supportModule.page.lookingFor")} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-ink-500">{t("supportModule.page.lookingFor")}</span>
              {[{ id: "", name: t("servicesModule.request.myself") }, ...children.map((item) => ({ id: item.userId, name: item.displayName }))].map((person) => {
                const isActive = person.id === (child?.userId ?? "");
                return (
                  <Link key={person.id} href={person.id ? `/workspace/support?for=${person.id}` : "/workspace/support"} aria-current={isActive ? "true" : undefined}
                    className={cn("flex min-h-11 items-center rounded-xl border px-3.5 font-medium", isActive ? "border-brand-500 bg-brand-50 text-brand-700" : "border-border-default bg-surface text-ink-600 hover:border-border-strong")}>
                    {person.name}
                  </Link>
                );
              })}
            </nav>
          )}
          <Programmes page={page} childId={child?.userId} />
        </>
      ) : <Applications page={page} people={[user.id, ...children.map((item) => item.userId)]} />}
    </div>
  );
}

async function Programmes({ page, childId }: { page: number; childId?: string }) {
  const { supabase } = await requireUser("/workspace/support");
  const { t, locale } = await getServerTranslations();
  const [programmes, matches] = await Promise.all([
    supabase.from("support_programmes").select("id, slug, title, deadline, per_person_cap_inr, organisations!inner(name)")
      .eq("status", "published").gte("deadline", todayInIndia()).order("deadline").order("id").limit(500),
    supabase.rpc("support_matches", { p_for: childId }),
  ]);
  if (programmes.error || matches.error) {
    console.error("Loading programmes failed:", programmes.error ?? matches.error);
    return <EmptyState icon={HandCoins} title={t("servicesModule.loadError")} description={t("servicesModule.loadErrorHelp")} />;
  }
  if (programmes.data.length === 0) return <EmptyState icon={HandCoins} title={t("supportModule.page.empty")} description={t("supportModule.page.emptyHelp")} />;
  const match = new Map(matches.data.map((row) => [row.programme_id, row]));
  // Matches first, then the nearest deadline. Budget and sponsor play no part.
  const sorted = programmes.data.toSorted((a, b) => Number(match.get(b.id)?.is_match ?? false) - Number(match.get(a.id)?.is_match ?? false));
  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-3xl text-sm leading-relaxed text-ink-500">{t("supportModule.page.matching")}</p>
      <ul className={LIST}>
        {sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((programme) => {
          const result = match.get(programme.id);
          return (
            <li key={programme.id} className="grid gap-4 px-5 py-5 sm:px-6 md:grid-cols-[1fr_16rem] md:gap-8">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <Link href={`/workspace/support/programmes/${programme.slug}${childId ? `?for=${childId}` : ""}`} className="font-semibold break-words text-ink-900 hover:text-brand-700">{programme.title}</Link>
                  {result?.is_match && <StatusPill status="match" tone="success" label={t("supportModule.page.match")} />}
                </div>
                <p className="mt-1 text-sm text-ink-600">{programme.organisations.name}</p>
                <p className="mt-2 text-sm text-ink-500">{t("supportModule.page.upTo", { amount: formatInr(programme.per_person_cap_inr) })} · {t("supportModule.page.applyBy", { date: formatDate(programme.deadline, locale) })}</p>
              </div>
              {result && <MatchReasons reasons={result.reasons as unknown as MatchReason[]} />}
            </li>
          );
        })}
      </ul>
      <Pagination page={page} total={sorted.length} pageSize={PAGE_SIZE} path="/workspace/support" params={{ for: childId }} />
    </div>
  );
}

async function Applications({ page, people }: { page: number; people: string[] }) {
  const { user, supabase } = await requireUser("/workspace/support");
  const { t, locale } = await getServerTranslations();
  const { data, error, count } = await supabase.from("support_applications")
    .select("id, applicant_id, need_title, amount_requested_inr, committed_inr, status, created_at, support_programmes(title), organisations(name)", { count: "exact" })
    .in("applicant_id", people).order("updated_at", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) {
    console.error("Loading support applications failed:", error);
    return <EmptyState icon={HandCoins} title={t("servicesModule.loadError")} description={t("servicesModule.loadErrorHelp")} />;
  }
  if (data.length === 0) {
    return <EmptyState icon={HandCoins} title={t("supportModule.page.noApplications")} description={t("supportModule.page.noApplicationsHelp")}
      action={<Link href="/workspace/support" className={buttonClass("secondary")}>{t("supportModule.page.browse")}</Link>} />;
  }
  const cards = await getMemberCards(supabase, data.map((row) => row.applicant_id));
  return (
    <div className="flex flex-col gap-4">
      <ul className={LIST}>
        {data.map((row) => {
          const who = row.applicant_id === user.id ? null : cards.get(row.applicant_id)?.displayName;
          return (
            <li key={row.id} className="relative flex flex-col gap-2 px-5 py-4 hover:bg-surface-muted sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
              <div className="min-w-0">
                <Link href={`/workspace/support/applications/${row.id}`} className="font-semibold break-words text-ink-900 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand-500 focus-visible:after:ring-inset">{row.need_title}</Link>
                {/* A programme that went back to review is briefly unreadable to applicants. */}
                <p className="mt-0.5 text-sm text-ink-500">{[who, row.support_programmes?.title, row.organisations?.name].filter(Boolean).join(" · ")}</p>
                <p className="mt-0.5 text-sm text-ink-500 tabular-nums">
                  {row.committed_inr > 0 ? t("supportModule.page.committed", { amount: formatInr(row.committed_inr) }) : t("supportModule.page.asked", { amount: formatInr(row.amount_requested_inr), date: formatDate(row.created_at, locale) })}
                </p>
              </div>
              <StatusPill {...applicationStatus(t, row.status)} />
            </li>
          );
        })}
      </ul>
      <Pagination page={page} total={count ?? 0} pageSize={PAGE_SIZE} path="/workspace/support" params={{ tab: "applications" }} />
    </div>
  );
}
