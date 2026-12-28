import Link from "next/link";
import { ClipboardList, Plus } from "lucide-react";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { StatusPill } from "@/components/workspace/StatusPill";
import { TabLinks } from "@/components/workspace/TabLinks";
import { requireOrg } from "@/features/organisations/get-org";
import { getServerTranslations } from "@/i18n/server";
import { formatDate, todayInIndia } from "@/lib/format-date";
import { PAGE_SIZE, parsePage, type RawParams } from "../filters";
import { effectiveStatus, managePath, type PostingKind } from "../posting";
import { POSTING_ROLES } from "../roles";
import { Pagination } from "./Pagination";

const VIEWS = ["all", "drafts", "live", "ended"] as const;

/** The organisation's own listings, for both kinds. */
export async function ManageList({ kind, orgSlug, searchParams }: { kind: PostingKind; orgSlug: string; searchParams: RawParams }) {
  const { org, supabase } = await requireOrg(orgSlug, POSTING_ROLES[kind]);
  const { t, locale } = await getServerTranslations();
  const strings = kind === "job" ? "jobsModule" : "opportunitiesModule";
  const view = VIEWS.find((value) => value === searchParams.view) ?? "all";
  const page = parsePage(searchParams.page);
  const base = managePath(org.slug, kind);
  const today = todayInIndia();

  let query = supabase
    .from("postings")
    .select("id, title, status, deadline, method, applications(count), posting_internal(view_count)", { count: "exact" })
    .eq("org_id", org.id)
    .eq("kind", kind);
  if (view === "drafts") query = query.in("status", ["draft", "in_review", "rejected"]);
  else if (view === "live") query = query.in("status", ["published", "paused"]).gte("deadline", today);
  else if (view === "ended") query = query.or(`status.in.(closed,removed,archived),and(status.eq.published,deadline.lt.${today})`);
  else query = query.neq("status", "archived");
  const { data, count, error } = await query.order("updated_at", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) throw new Error(`Loading listings failed: ${error.message}`);

  const newLink = <Link href={`${base}/new`} className={buttonClass("primary")}><Plus aria-hidden className="h-4 w-4" />{t(`${strings}.manage.new`)}</Link>;
  return (
    <>
      <PageHeader title={t(`${strings}.manage.listTitle`)} description={t(`${strings}.manage.listDescription`)} actions={data.length > 0 ? newLink : undefined} />
      {org.verification_status !== "verified" && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{t("opportunitiesModule.manage.unverified")}</p>}
      <TabLinks
        label={t("opportunitiesModule.manage.filterLabel")}
        tabs={VIEWS.map((value) => ({ href: value === "all" ? base : `${base}?view=${value}`, label: t(`opportunitiesModule.manage.${value}`), active: view === value }))}
      />
      {data.length === 0 ? (
        <EmptyState icon={ClipboardList} title={t("opportunitiesModule.manage.empty")} description={t("opportunitiesModule.manage.emptyHint")} action={newLink} />
      ) : (
        <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
          {data.map((posting) => {
            const status = effectiveStatus(posting, today);
            const applicants = posting.applications[0]?.count ?? 0;
            const views = posting.posting_internal?.view_count ?? 0;
            const facts = [
              posting.deadline ? t("opportunitiesModule.list.applyBy", { date: formatDate(posting.deadline, locale) }) : t("opportunitiesModule.manage.noDeadline"),
              posting.method === "in_app" && (applicants === 1 ? t("opportunitiesModule.manage.applicantsOne") : t("opportunitiesModule.manage.applicants", { count: applicants })),
              views === 1 ? t("opportunitiesModule.manage.viewsOne") : t("opportunitiesModule.manage.views", { count: views }),
            ].filter(Boolean);
            return (
              <li key={posting.id} className="relative flex flex-col gap-2 p-5 transition-colors hover:bg-surface-muted sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
                <div className="min-w-0">
                  <h2 className="font-semibold break-words text-ink-900"><Link href={`${base}/${posting.id}`} className="rounded after:absolute after:inset-0">{posting.title}</Link></h2>
                  <p className="mt-1 text-sm text-ink-500">{facts.join(" · ")}</p>
                </div>
                <StatusPill status={status} label={t(`workspace.status.${status}`)} />
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} pageCount={Math.ceil((count ?? 0) / PAGE_SIZE)} hrefFor={(next) => `${base}?view=${view}&page=${next}`} />
    </>
  );
}
