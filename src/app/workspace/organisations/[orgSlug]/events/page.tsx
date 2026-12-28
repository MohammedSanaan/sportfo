import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { StatusPill } from "@/components/workspace/StatusPill";
import { TabLinks } from "@/components/workspace/TabLinks";
import { buttonClass } from "@/components/workspace/button-class";
import { DateBlock } from "@/features/events/components/DateBlock";
import { Pagination } from "@/features/events/components/Pagination";
import { formatDayRange } from "@/features/events/dates";
import { EVENT_ROLES, first, PAGE_SIZE, pageNumber } from "@/features/events/labels";
import { requireOrg } from "@/features/organisations/get-org";
import { getServerTranslations } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return { title: t("eventsModule.manage.metaTitle") };
}

export default async function OrganisationEventsPage({ params, searchParams }: PageProps<"/workspace/organisations/[orgSlug]/events">) {
  const { orgSlug } = await params;
  const { org, supabase } = await requireOrg(orgSlug, [...EVENT_ROLES]);
  const [{ t, locale }, query] = await Promise.all([getServerTranslations(), searchParams]);
  const isPast = first(query.tab) === "past";
  const page = pageNumber(query.page);
  const base = `/workspace/organisations/${org.slug}/events`;
  const now = new Date().toISOString();
  const request = supabase.from("events").select("id, title, sport, status, starts_at, ends_at", { count: "exact" }).eq("org_id", org.id);
  const { data, count, error } = await (isPast
    ? request.or(`status.in.(cancelled,completed,removed),and(status.eq.published,ends_at.lt.${now})`)
    : request.or(`status.in.(draft,in_review,rejected),and(status.eq.published,ends_at.gte.${now})`))
    .order("starts_at", { ascending: !isPast })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) console.error("organisation events failed:", error);
  const events = data ?? [];
  const { data: active } = events.length > 0
    ? await supabase.rpc("get_managed_event_totals", { p_events: events.map((event) => event.id) })
    : { data: [] };
  const totals = new Map((active ?? []).map((row) => [row.event_id, row]));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("eventsModule.manage.title")}
        description={t("eventsModule.manage.description")}
        actions={<Link href={`${base}/new`} className={buttonClass("primary")}>{t("eventsModule.manage.create")}</Link>}
      />
      <TabLinks
        label={t("eventsModule.manage.tabs")}
        tabs={[
          { href: base, label: t("eventsModule.manage.current"), active: !isPast },
          { href: `${base}?tab=past`, label: t("eventsModule.manage.past"), active: isPast },
        ]}
      />
      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{t("eventsModule.common.loadError")}</p>
      ) : events.length === 0 ? (
        <EmptyState icon={CalendarPlus} title={t(isPast ? "eventsModule.manage.emptyPast" : "eventsModule.manage.empty")} description={isPast ? undefined : t("eventsModule.manage.emptyDescription")} />
      ) : (
        <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
          {events.map((event) => {
            const total = totals.get(event.id);
            return (
              <li key={event.id} className="relative flex gap-4 p-4 hover:bg-surface-muted sm:p-5">
                <DateBlock iso={event.starts_at} locale={locale} />
                <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:justify-between sm:gap-6">
                  <div className="min-w-0">
                    <h2 className="font-semibold text-pretty text-ink-900"><Link href={`${base}/${event.id}`} className="after:absolute after:inset-0">{event.title}</Link></h2>
                    <p className="mt-1 text-sm text-ink-600">{event.sport} · {formatDayRange(event.starts_at, event.ends_at, locale)}</p>
                    {total && total.confirmed + total.pending > 0 && (
                      <p className="mt-0.5 text-sm text-ink-500">
                        {[t("eventsModule.manage.registered", { count: total.confirmed }), total.pending > 0 && t("eventsModule.manage.waiting", { count: total.pending })].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </div>
                  <StatusPill status={event.status} label={t(`workspace.status.${event.status}`)} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} total={count ?? 0} pageSize={PAGE_SIZE} query={{ tab: isPast ? "past" : undefined }} path={base} />
    </div>
  );
}
