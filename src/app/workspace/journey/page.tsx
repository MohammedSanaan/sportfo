import type { Metadata } from "next";
import Link from "next/link";
import { Milestone } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { TabLinks } from "@/components/workspace/TabLinks";
import { buttonClass } from "@/components/workspace/button-class";
import { Provenance } from "@/features/member-profile/components/Provenance";
import { groupByYear, sortTimeline, type TimelineEntry } from "@/features/member-profile/timeline";
import { RECORD_KINDS } from "@/features/member-profile/validation";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { formatDate } from "@/lib/format-date";

export const metadata: Metadata = { title: "Your journey | SportFo" };

const PAGE_SIZE = 20;
const KINDS = ["achievement", ...RECORD_KINDS];

export default async function JourneyPage({ searchParams }: PageProps<"/workspace/journey">) {
  const { user, supabase } = await requireUser("/workspace/journey");
  const { t, locale } = await getServerTranslations();
  const j = (key: string) => t(`profileModule.journey.${key}`);
  const params = await searchParams;
  const kind = KINDS.find((value) => value === params.kind);
  const [records, athlete] = await Promise.all([
    supabase.from("sporting_records").select("*").eq("user_id", user.id).order("started_on", { ascending: false }).limit(500),
    supabase.from("athlete_profiles").select("is_public, athlete_achievements(*)").eq("user_id", user.id).maybeSingle(),
  ]);
  const failed = records.error ?? athlete.error;
  if (failed) console.error("journey failed:", failed);

  const compact = (...values: Array<string | null | false | undefined>) => values.filter((value): value is string => Boolean(value));
  const isPublic = athlete.data?.is_public ?? false;
  const all = sortTimeline([
    ...(records.data ?? []).map((row): TimelineEntry => ({
      id: row.id, type: "record", kind: row.kind, title: row.title, date: row.started_on, endDate: row.ended_on, details: row.details,
      meta: compact(row.result, row.organisation, row.sport, row.level && t(`profileModule.levels.${row.level}`), row.location),
      status: row.verification_status, isShown: row.visibility === "profile" && isPublic,
    })),
    ...(athlete.data?.athlete_achievements ?? []).map((row): TimelineEntry => ({
      id: row.id, type: "achievement", kind: "achievement", title: row.title || t("profileModule.journey.kinds.achievement"), date: row.achievement_date, endDate: null, details: row.description,
      meta: compact(
        row.medal_type ? t(`options.medalType.${row.medal_type}`) : row.achievement_type === "other" ? row.achievement_type_other : row.achievement_type && t(`options.achievementType.${row.achievement_type}`),
        row.issuing_organization === "other" ? row.issuing_organization_other : row.issuing_organization && t(`options.issuingOrganization.${row.issuing_organization}`),
        row.certificate_level && t(`options.certificateLevel.${row.certificate_level}`),
      ),
      status: row.verification_status, isShown: isPublic,
    })),
  ]);
  const entries = kind ? all.filter((entry) => entry.kind === kind) : all;
  const pages = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number(params.page) || 1));
  const href = (next: { kind?: string; page?: number }) => {
    const query = new URLSearchParams({ ...(next.kind && { kind: next.kind }), ...((next.page ?? 1) > 1 && { page: String(next.page) }) }).toString();
    return query ? `/workspace/journey?${query}` : "/workspace/journey";
  };
  const addButtons = (
    <>
      {athlete.data && <Link href="/workspace/journey/new?type=achievement" className={buttonClass("secondary")}>{j("addAchievement")}</Link>}
      <Link href="/workspace/journey/new" className={buttonClass()}>{j("add")}</Link>
    </>
  );

  return (
    <>
      <PageHeader title={j("title")} description={j("description")} actions={all.length > 0 && addButtons} />
      {failed ? (
        <Panel><p className="text-sm text-ink-600">{t("profileModule.loadError")}</p></Panel>
      ) : all.length === 0 ? (
        <EmptyState icon={Milestone} title={j("emptyTitle")} description={j("emptyDescription")} action={addButtons} />
      ) : (
        <>
          <TabLinks label={j("filter")} tabs={[
            { href: href({}), label: j("all"), active: !kind },
            ...KINDS.map((value) => ({ href: href({ kind: value }), label: j(`kindsPlural.${value}`), active: kind === value, count: all.filter((entry) => entry.kind === value).length })),
          ]} />
          {entries.length === 0 && <EmptyState icon={Milestone} title={j("emptyFiltered")} description={j("emptyFilteredDescription")} />}
          {groupByYear(entries.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)).map((group) => (
            <section key={group.year} className="grid gap-3 md:grid-cols-[6rem_1fr] md:gap-6">
              <h2 className="text-lg font-semibold tracking-tight text-ink-900 tabular-nums md:pt-5">{group.year || j("undated")}</h2>
              <ol className="divide-y divide-border-default rounded-2xl border border-border-default bg-surface">
                {group.entries.map((entry) => (
                  <li key={entry.id} className="relative p-5 transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-surface-muted sm:px-6">
                    <p className="text-sm text-ink-500">
                      {j(`kinds.${entry.kind}`)}
                      {entry.date && <> · {formatDate(entry.date, locale)}{entry.endDate ? ` – ${formatDate(entry.endDate, locale)}` : ""}</>}
                    </p>
                    <h3 className="mt-1 font-semibold break-words text-ink-900">
                      <Link href={`/workspace/journey/${entry.type}/${entry.id}`} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand-500 focus-visible:after:ring-inset">{entry.title}</Link>
                    </h3>
                    {entry.meta.length > 0 && <p className="mt-1 text-sm break-words text-ink-600">{entry.meta.join(" · ")}</p>}
                    {entry.details && <p className="mt-2 line-clamp-2 max-w-prose text-sm leading-relaxed break-words text-ink-500">{entry.details}</p>}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
                      <Provenance status={entry.status} />
                      <span className="text-sm text-ink-500">{j(entry.isShown ? "onProfile" : "private")}</span>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ))}
          {pages > 1 && (
            <nav className="flex items-center justify-between gap-4">
              {page > 1 ? <Link href={href({ kind, page: page - 1 })} className={buttonClass("secondary")}>{t("workspace.previous")}</Link> : <span />}
              <span className="text-sm text-ink-500 tabular-nums">{t("workspace.pageOf", { page, total: pages })}</span>
              {page < pages ? <Link href={href({ kind, page: page + 1 })} className={buttonClass("secondary")}>{t("workspace.next")}</Link> : <span />}
            </nav>
          )}
          <p className="max-w-prose text-sm leading-relaxed text-ink-500">{j("provenanceNote")}</p>
        </>
      )}
    </>
  );
}
