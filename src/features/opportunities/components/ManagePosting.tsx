import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Download, ExternalLink, Users } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { TabLinks } from "@/components/workspace/TabLinks";
import { APPLICATION_STATUSES, type DisclosedFields } from "@/features/applications/status";
import { requireOrg } from "@/features/organisations/get-org";
import { getServerTranslations } from "@/i18n/server";
import { formatDate, formatDateTime, todayInIndia } from "@/lib/format-date";
import { PAGE_SIZE, parsePage, type RawParams } from "../filters";
import { effectiveStatus, managePath, postingHref, type PostingKind } from "../posting";
import { isUuid, POSTING_ROLES } from "../roles";
import { Pagination } from "./Pagination";
import { PostingActions } from "./PostingActions";
import { PostingFacts, PostingText } from "./PostingContent";

interface ManagePostingProps { kind: PostingKind; orgSlug: string; id: string; searchParams: RawParams }

/** One listing for its team: state, actions, applicants and preview. */
export async function ManagePosting({ kind, orgSlug, id, searchParams }: ManagePostingProps) {
  if (!isUuid(id)) notFound();
  const { org, role, supabase } = await requireOrg(orgSlug, POSTING_ROLES[kind]);
  const { t } = await getServerTranslations();
  const { data: posting, error } = await supabase.from("postings").select("*, posting_internal(*)").eq("id", id).eq("org_id", org.id).eq("kind", kind).maybeSingle();
  if (error) throw new Error(`Loading listing failed: ${error.message}`);
  if (!posting) notFound();

  const strings = kind === "job" ? "jobsModule" : "opportunitiesModule";
  const base = managePath(org.slug, kind, posting.id);
  const status = effectiveStatus(posting, todayInIndia());
  const hasApplicants = !["draft", "in_review", "rejected"].includes(status) || Boolean(posting.published_at);
  const preview = !hasApplicants || searchParams.tab === "preview";
  const internal = posting.posting_internal;
  const alerted = internal?.notified_count ?? 0;

  return (
    <>
      <PageHeader
        title={posting.title}
        back={{ href: managePath(org.slug, kind), label: t(`${strings}.manage.back`) }}
        actions={<PostingActions id={posting.id} kind={kind} orgSlug={org.slug} status={status} canSubmit={org.verification_status === "verified"} />}
      />
      <div className="-mt-3 flex flex-col gap-3 text-sm text-ink-600">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <StatusPill status={status} label={t(`workspace.status.${status}`)} />
          {status !== "published" && <span>{t(`opportunitiesModule.manage.state.${status}`)}</span>}
          {posting.published_at && <span>{internal?.view_count === 1 ? t("opportunitiesModule.manage.viewsOne") : t("opportunitiesModule.manage.views", { count: internal?.view_count ?? 0 })}</span>}
          {alerted > 0 && <span>{alerted === 1 ? t("opportunitiesModule.manage.alertedOne") : t("opportunitiesModule.manage.alerted", { count: alerted })}</span>}
          {["published", "expired", "paused", "closed"].includes(status) && (
            <Link href={postingHref(kind, posting.slug)} className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline">
              {t("opportunitiesModule.manage.viewPublic")}<ArrowUpRight aria-hidden className="h-4 w-4" />
            </Link>
          )}
        </div>
        {internal?.review_note && ["rejected", "removed"].includes(status) && (
          <p className="rounded-xl bg-red-50 px-4 py-3 leading-relaxed break-words text-red-800">{t("opportunitiesModule.manage.reviewNote", { note: internal.review_note })}</p>
        )}
      </div>
      {hasApplicants && (
        <TabLinks
          label={t("opportunitiesModule.manage.tabs.label")}
          tabs={[
            { href: base, label: t("opportunitiesModule.manage.tabs.applicants"), active: !preview },
            { href: `${base}?tab=preview`, label: t("opportunitiesModule.manage.tabs.preview"), active: preview },
          ]}
        />
      )}
      {preview ? (
        <Panel title={hasApplicants ? undefined : t("opportunitiesModule.manage.tabs.preview")}>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem]">
            <PostingText posting={posting} />
            <PostingFacts posting={posting} />
          </div>
        </Panel>
      ) : posting.method === "external" ? (
        <EmptyState icon={ExternalLink} title={t("jobsModule.board.external")} description={t("jobsModule.board.externalHint", { url: posting.external_url ?? "" })} />
      ) : (
        <Applicants supabase={supabase} postingId={posting.id} base={base} searchParams={searchParams} canExport={(role === "owner" || role === "admin") && posting.status !== "removed"} />
      )}
    </>
  );
}

interface ApplicantsProps {
  supabase: Awaited<ReturnType<typeof requireOrg>>["supabase"]; postingId: string; base: string; searchParams: RawParams; canExport: boolean;
}

async function Applicants({ supabase, postingId, base, searchParams, canExport }: ApplicantsProps) {
  const { t, locale } = await getServerTranslations();
  const status = APPLICATION_STATUSES.find((value) => value === searchParams.status);
  const name = typeof searchParams.name === "string" ? searchParams.name.trim().slice(0, 100) : "";
  const page = parsePage(searchParams.page);

  // Searching by name needs the disclosed details; without a search, people
  // who withdrew (whose details are gone) still show as a row.
  let query = supabase
    .from("applications")
    .select(name ? "*, application_disclosures!inner(fields, documents)" : "*, application_disclosures(fields, documents)", { count: "exact" })
    .eq("posting_id", postingId);
  if (status) query = query.eq("status", status);
  if (name) query = query.ilike("application_disclosures.fields->>full_name", `%${name.replace(/[\\%_]/g, "\\$&")}%`);
  const [{ data, count, error }, { data: all }] = await Promise.all([
    query.order("created_at", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    supabase.from("applications").select("status").eq("posting_id", postingId),
  ]);
  if (error) {
    console.error("Loading applicants failed:", error);
    return <EmptyState icon={Users} title={t("jobsModule.board.error")} description={t("opportunitiesModule.list.errorHint")} />;
  }
  const total = all?.length ?? 0;
  if (total === 0) return <EmptyState icon={Users} title={t("jobsModule.board.empty")} description={t("jobsModule.board.emptyHint")} />;

  const link = (params: Record<string, string | number | undefined>) => {
    const search = new URLSearchParams(Object.entries({ status, name, ...params }).filter(([, value]) => value).map(([key, value]) => [key, String(value)]));
    return search.size ? `${base}?${search}` : base;
  };
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <form action={base} role="search" className="flex w-full items-end gap-2.5 sm:w-auto">
          {status && <input type="hidden" name="status" value={status} />}
          <div className="min-w-0 flex-1 sm:w-64"><Input id="applicant-name" name="name" type="search" label={t("jobsModule.board.search")} defaultValue={name} /></div>
          <button type="submit" className={buttonClass("secondary", "min-h-12")}>{t("jobsModule.board.searchButton")}</button>
        </form>
        {canExport && (
          <div className="text-sm">
            {/* A plain link: prefetching would record an export nobody asked for. */}
            <a href={`${base}/export`} download className={buttonClass("secondary")}><Download aria-hidden className="h-4 w-4" />{t("jobsModule.board.export")}</a>
            <p className="mt-1.5 text-ink-500">{t("jobsModule.board.exportHint")}</p>
          </div>
        )}
      </div>
      <TabLinks
        label={t("jobsModule.board.statusLabel")}
        tabs={[
          { href: link({ status: undefined }), label: t("jobsModule.board.all"), active: !status, count: total },
          ...APPLICATION_STATUSES.map((value) => ({
            href: link({ status: value }), label: t(`workspace.status.${value}`), active: status === value, count: all?.filter((row) => row.status === value).length,
          })),
        ]}
      />
      {data.length === 0 ? (
        <EmptyState icon={Users} title={t("jobsModule.board.emptyFilter")} />
      ) : (
        <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
          {data.map((application) => {
            const disclosure = application.application_disclosures;
            const fields = (disclosure?.fields ?? {}) as DisclosedFields;
            const documents = Array.isArray(disclosure?.documents) ? disclosure.documents.length : 0;
            const facts = [
              t("jobsModule.board.appliedOn", { date: formatDate(application.created_at, locale) }),
              fields.sports, fields.location,
              documents > 0 && (documents === 1 ? t("jobsModule.board.documentsOne") : t("jobsModule.board.documentsCount", { count: documents })),
              application.interview_at && application.status === "interview" && t("jobsModule.applications.interview", { date: formatDateTime(application.interview_at, locale) }),
            ].filter(Boolean);
            return (
              <li key={application.id} className="relative flex flex-col gap-2 p-5 transition-colors hover:bg-surface-muted sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
                <div className="min-w-0">
                  <h2 className="font-semibold break-words text-ink-900">
                    <Link href={`${base}/applicants/${application.id}`} className="rounded after:absolute after:inset-0">{fields.full_name ?? t("jobsModule.board.unavailableName")}</Link>
                  </h2>
                  <p className="mt-1 text-sm break-words text-ink-500">{facts.join(" · ")}</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  {application.is_junior && <StatusPill status="junior" tone="warning" label={t("jobsModule.board.junior")} />}
                  {!application.viewed_at && application.status === "submitted" && <StatusPill status="new" label={t("jobsModule.board.newBadge")} />}
                  <StatusPill status={application.status} label={t(`workspace.status.${application.status}`)} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} pageCount={Math.ceil((count ?? 0) / PAGE_SIZE)} hrefFor={(next) => link({ page: next })} />
    </div>
  );
}
