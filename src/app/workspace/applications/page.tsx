import type { Metadata } from "next";
import Link from "next/link";
import { Bookmark, FileText } from "lucide-react";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { StatusPill } from "@/components/workspace/StatusPill";
import { TabLinks } from "@/components/workspace/TabLinks";
import { ACTIVE_STATUSES, PAST_STATUSES } from "@/features/applications/status";
import { Pagination } from "@/features/opportunities/components/Pagination";
import { SaveButton } from "@/features/opportunities/components/SaveButton";
import { PAGE_SIZE, parsePage } from "@/features/opportunities/filters";
import { effectiveStatus, postingHref } from "@/features/opportunities/posting";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate, formatDateTime, todayInIndia } from "@/lib/format-date";

export const metadata: Metadata = { title: "My applications | SportFo" };

const LIST = "divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface";
const ROW = "relative flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6";

export default async function ApplicationsPage({ searchParams }: PageProps<"/workspace/applications">) {
  const params = await searchParams;
  const { user, access, supabase } = await requireUser("/workspace/applications");
  const { t, locale } = await getServerTranslations();
  const s = (key: string, vars?: Record<string, string | number>) => t(`jobsModule.applications.${key}`, vars);
  const tabs = ["active", "past", "saved", ...(access.children > 0 ? ["family"] : [])];
  const tab = tabs.find((value) => value === params.tab) ?? "active";
  const page = parsePage(params.page);
  const from = (page - 1) * PAGE_SIZE;
  const today = todayInIndia();
  const hrefFor = (value: string, next = 1) => `/workspace/applications?tab=${value}${next > 1 ? `&page=${next}` : ""}`;

  const header = (
    <>
      <PageHeader title={s("title")} description={s("description")} />
      <TabLinks label={s("tabs.label")} tabs={tabs.map((value) => ({ href: hrefFor(value), label: s(`tabs.${value}`), active: tab === value }))} />
    </>
  );
  const empty = (
    <EmptyState
      icon={tab === "saved" ? Bookmark : FileText} title={s(`empty.${tab}`)} description={s(`emptyHint.${tab}`)}
      action={tab === "family" ? undefined : (
        <>
          <Link href="/opportunities" className={buttonClass("secondary")}>{s("browseOpportunities")}</Link>
          <Link href="/jobs" className={buttonClass("secondary")}>{s("browseJobs")}</Link>
        </>
      )}
    />
  );
  const failed = <EmptyState icon={FileText} title={s("error")} description={s("errorHint")} />;

  if (tab === "saved") {
    const { data, count, error } = await supabase
      .from("posting_saves")
      .select("posting_id, postings!inner(id, kind, slug, title, status, deadline, organisations(name))", { count: "exact" })
      .eq("user_id", user.id).order("created_at", { ascending: false }).range(from, from + PAGE_SIZE - 1);
    if (error) console.error("Loading saved listings failed:", error);
    return (
      <>
        {header}
        {error ? failed : !data?.length ? empty : (
          <ul className={LIST}>
            {data.map(({ postings: posting }) => {
              const status = effectiveStatus(posting, today);
              return (
                <li key={posting.id} className={ROW}>
                  <div className="min-w-0">
                    <Link href={postingHref(posting.kind, posting.slug)} className="font-semibold break-words text-ink-900 hover:text-brand-700">{posting.title}</Link>
                    <p className="mt-1 text-sm text-ink-500">
                      {[posting.organisations?.name, posting.deadline && t("opportunitiesModule.list.applyBy", { date: formatDate(posting.deadline, locale) })].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    {status !== "published" && <StatusPill status={status} label={t(`workspace.status.${status}`)} />}
                    <SaveButton id={posting.id} saved />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <Pagination page={page} pageCount={Math.ceil((count ?? 0) / PAGE_SIZE)} hrefFor={(next) => hrefFor(tab, next)} />
      </>
    );
  }

  let people = [user.id];
  if (tab === "family") {
    const { data: links } = await supabase.from("guardian_links").select("child_user_id").eq("guardian_user_id", user.id).eq("status", "verified");
    people = (links ?? []).map((link) => link.child_user_id);
  }
  let query = supabase
    .from("applications")
    .select("id, status, created_at, interview_at, applicant_id, postings(title), organisations(name)", { count: "exact" })
    .in("applicant_id", people);
  if (tab !== "family") query = query.in("status", tab === "past" ? PAST_STATUSES : ACTIVE_STATUSES);
  const { data, count, error } = await query.order("created_at", { ascending: false }).range(from, from + PAGE_SIZE - 1);
  if (error) console.error("Loading applications failed:", error);
  const cards = tab === "family" ? await getMemberCards(supabase, (data ?? []).map((row) => row.applicant_id)) : null;

  return (
    <>
      {header}
      {error ? failed : !data?.length ? empty : (
        <ul className={LIST}>
          {data.map((row) => (
            <li key={row.id} className={`${ROW} transition-colors hover:bg-surface-muted`}>
              <div className="min-w-0">
                <h2 className="font-semibold break-words text-ink-900">
                  <Link href={`/workspace/applications/${row.id}`} className="rounded after:absolute after:inset-0">{row.postings?.title}</Link>
                </h2>
                <p className="mt-1 text-sm break-words text-ink-500">
                  {[cards?.get(row.applicant_id)?.displayName, row.organisations?.name, s("applied", { date: formatDate(row.created_at, locale) }),
                    row.status === "interview" && row.interview_at && s("interview", { date: formatDateTime(row.interview_at, locale) })].filter(Boolean).join(" · ")}
                </p>
              </div>
              <StatusPill status={row.status} label={t(`workspace.status.${row.status}`)} />
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} pageCount={Math.ceil((count ?? 0) / PAGE_SIZE)} hrefFor={(next) => hrefFor(tab, next)} />
    </>
  );
}
