import type { Metadata } from "next";
import Link from "next/link";
import { HandCoins } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { StatusPill } from "@/components/workspace/StatusPill";
import { buttonClass } from "@/components/workspace/button-class";
import { requireOrg } from "@/features/organisations/get-org";
import { effectiveVerification } from "@/features/organisations/verification";
import { Pagination, pageNumber } from "@/features/services/components/Pagination";
import { getServerTranslations } from "@/i18n/server";
import { formatDate, todayInIndia } from "@/lib/format-date";
import { formatInr } from "@/lib/format-inr";

export const metadata: Metadata = { title: "Support programmes | SportFo" };

const PAGE_SIZE = 20;

export default async function OrgSupportPage({ params, searchParams }: PageProps<"/workspace/organisations/[orgSlug]/support">) {
  const { orgSlug } = await params;
  const { org, supabase } = await requireOrg(orgSlug, ["owner", "admin"]);
  const { t, locale } = await getServerTranslations();
  const page = pageNumber((await searchParams).page);
  const isVerified = effectiveVerification(org, todayInIndia()) === "verified";
  const { data, error, count } = await supabase.from("support_programmes")
    .select("id, title, status, deadline, budget_inr, support_applications(status, committed_inr)", { count: "exact" })
    .eq("org_id", org.id).order("created_at", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) console.error("Loading support programmes failed:", error);
  const create = <Link href={`/workspace/organisations/${orgSlug}/support/new`} className={buttonClass("primary")}>{t("supportModule.manage.new")}</Link>;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-xl font-bold tracking-tight text-ink-900">{t("supportModule.manage.title")}</h1>
          <p className="mt-1 text-sm leading-relaxed text-ink-500">{t("supportModule.manage.description")}</p>
        </div>
        {isVerified && Boolean(data?.length) && create}
      </div>
      {!isVerified && <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{t("supportModule.manage.unverified")}</p>}
      {!data ? <EmptyState icon={HandCoins} title={t("servicesModule.loadError")} description={t("servicesModule.loadErrorHelp")} />
        : data.length === 0 ? <EmptyState icon={HandCoins} title={t("supportModule.manage.empty")} description={t("supportModule.manage.emptyHelp")} action={isVerified && create} />
        : (
          <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
            {data.map((programme) => {
              const committed = programme.support_applications.reduce((sum, row) => sum + row.committed_inr, 0);
              const waiting = programme.support_applications.filter((row) => ["submitted", "under_review"].includes(row.status)).length;
              return (
                <li key={programme.id} className="relative flex flex-col gap-2 px-5 py-4 hover:bg-surface-muted sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
                  <div className="min-w-0">
                    <Link href={`/workspace/organisations/${orgSlug}/support/${programme.id}`} className="font-semibold break-words text-ink-900 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand-500 focus-visible:after:ring-inset">{programme.title}</Link>
                    <p className="mt-0.5 text-sm text-ink-500 tabular-nums">{t("supportModule.manage.committedOf", { committed: formatInr(committed), budget: formatInr(programme.budget_inr) })} · {t("supportModule.page.applyBy", { date: formatDate(programme.deadline, locale) })}</p>
                    {waiting > 0 && <p className="mt-0.5 text-sm font-medium text-brand-700">{t(waiting === 1 ? "supportModule.manage.waitingOne" : "supportModule.manage.waiting", { count: waiting })}</p>}
                  </div>
                  <StatusPill status={programme.status} label={t(`workspace.status.${programme.status}`)} />
                </li>
              );
            })}
          </ul>
        )}
      <Pagination page={page} total={count ?? 0} pageSize={PAGE_SIZE} path={`/workspace/organisations/${orgSlug}/support`} params={{}} />
    </div>
  );
}
