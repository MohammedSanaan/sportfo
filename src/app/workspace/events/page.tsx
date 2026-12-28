import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { StatusPill } from "@/components/workspace/StatusPill";
import { TabLinks } from "@/components/workspace/TabLinks";
import { buttonClass } from "@/components/workspace/button-class";
import { DateBlock } from "@/features/events/components/DateBlock";
import { Pagination } from "@/features/events/components/Pagination";
import { formatWhen } from "@/features/events/dates";
import { first, PAGE_SIZE, pageNumber } from "@/features/events/labels";
import { getMyPeople } from "@/features/events/queries";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return { title: t("eventsModule.mine.metaTitle") };
}

export default async function MyEventsPage({ searchParams }: PageProps<"/workspace/events">) {
  const { user, supabase } = await requireUser("/workspace/events");
  const [{ t, locale }, params, people] = await Promise.all([getServerTranslations(), searchParams, getMyPeople(user.id)]);
  const isPast = first(params.tab) === "past";
  const page = pageNumber(params.page);
  const { data, error } = await supabase.rpc("get_my_event_registrations", { p_past: isPast, p_limit: PAGE_SIZE, p_offset: (page - 1) * PAGE_SIZE });
  if (error) console.error("my registrations failed:", error);
  const rows = data ?? [];

  return (
    <>
      <PageHeader
        title={t("eventsModule.mine.title")}
        description={t("eventsModule.mine.description")}
        actions={<Link href="/events" className={buttonClass("primary")}>{t("eventsModule.mine.find")}</Link>}
      />
      <TabLinks
        label={t("eventsModule.mine.tabs")}
        tabs={[
          { href: "/workspace/events", label: t("eventsModule.mine.upcoming"), active: !isPast },
          { href: "/workspace/events?tab=past", label: t("eventsModule.mine.past"), active: isPast },
        ]}
      />
      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{t("eventsModule.common.loadError")}</p>
      ) : rows.length === 0 ? (
        <EmptyState icon={CalendarDays} title={t(isPast ? "eventsModule.mine.emptyPast" : "eventsModule.mine.empty")} description={t(isPast ? "eventsModule.mine.emptyPastDescription" : "eventsModule.mine.emptyDescription")} />
      ) : (
        <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
          {rows.map((row) => {
            const person = people.find((item) => item.id === row.user_id);
            return (
              <li key={row.id} className="relative flex gap-4 p-4 hover:bg-surface-muted sm:p-5">
                <DateBlock iso={row.starts_at} locale={locale} />
                <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:justify-between sm:gap-6">
                  <div className="min-w-0">
                    <h2 className="font-semibold text-pretty text-ink-900"><Link href={`/workspace/events/${row.id}`} className="after:absolute after:inset-0">{row.title}</Link></h2>
                    <p className="mt-1 text-sm text-ink-600">{formatWhen(row.starts_at, row.ends_at, locale)}</p>
                    <p className="mt-0.5 text-sm text-ink-500">{[row.category_name, person?.isChild && t("eventsModule.mine.forChild", { name: person.name })].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-start gap-2">
                    {row.status === "confirmed" && row.payment_status === "pending" && <StatusPill status="pending" label={t("eventsModule.common.paymentStatus.pending")} />}
                    <StatusPill status={row.status} label={t(`workspace.status.${row.status}`)} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} total={rows[0]?.total_count ?? 0} pageSize={PAGE_SIZE} query={{ tab: isPast ? "past" : undefined }} path="/workspace/events" />
    </>
  );
}
