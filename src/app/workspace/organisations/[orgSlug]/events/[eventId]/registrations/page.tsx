import type { Metadata } from "next";
import { Users } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { EmptyState } from "@/components/workspace/EmptyState";
import { TabLinks } from "@/components/workspace/TabLinks";
import { buttonClass } from "@/components/workspace/button-class";
import { AnnounceDialog } from "@/features/events/components/AnnounceDialog";
import { Pagination } from "@/features/events/components/Pagination";
import { RegistrantList } from "@/features/events/components/RegistrantList";
import { isEventDay } from "@/features/events/dates";
import { first, isUuid, PAGE_SIZE, pageNumber } from "@/features/events/labels";
import { getManagedEvent } from "@/features/events/queries";
import { getServerTranslations } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return { title: `${t("eventsModule.registrants.title")} | SportFo` };
}

const STATUSES = ["pending", "confirmed", "waitlisted", "rejected", "withdrawn", "cancelled"];

export default async function RegistrationsPage({ params, searchParams }: PageProps<"/workspace/organisations/[orgSlug]/events/[eventId]/registrations">) {
  const [{ orgSlug, eventId }, query] = await Promise.all([params, searchParams]);
  const { org, event, supabase } = await getManagedEvent(orgSlug, eventId);
  const { t } = await getServerTranslations();
  const base = `/workspace/organisations/${org.slug}/events/${event.id}/registrations`;
  const status = STATUSES.includes(first(query.status)) ? first(query.status) : undefined;
  const category = isUuid(first(query.category)) ? first(query.category) : undefined;
  const q = first(query.q).slice(0, 100) || undefined;
  const page = pageNumber(query.page);
  const [registrants, statuses] = await Promise.all([
    supabase.rpc("get_event_registrants", { p_event: event.id, p_category: category, p_status: status, p_query: q, p_limit: PAGE_SIZE, p_offset: (page - 1) * PAGE_SIZE }),
    Promise.all(STATUSES.map(async (value) => {
      let request = supabase.from("event_registrations").select("id", { count: "exact", head: true }).eq("event_id", event.id).eq("status", value);
      if (category) request = request.eq("category_id", category);
      return { value, count: (await request).count ?? 0 };
    })),
  ]);
  if (registrants.error) console.error("get_event_registrants failed:", registrants.error);
  const rows = registrants.data ?? [];
  const link = (value?: string) => {
    const search = new URLSearchParams(Object.entries({ status: value, category, q }).filter((pair): pair is [string, string] => Boolean(pair[1])));
    return search.size > 0 ? `${base}?${search}` : base;
  };
  const categories = event.event_categories.map(({ id, name }) => ({ value: id, label: name }));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <p className="max-w-md text-sm leading-relaxed text-ink-500">{t("eventsModule.registrants.downloadHelp")}</p>
        <div className="flex flex-wrap gap-2.5">
          {event.published_at && !["rejected", "removed"].includes(event.status) && <AnnounceDialog eventId={event.id} categories={categories} />}
          {/* A plain link: prefetching this would write an audit entry nobody asked for. */}
          <a href={`/workspace/organisations/${org.slug}/events/${event.id}/export`} download className={buttonClass("secondary")}>{t("eventsModule.registrants.download")}</a>
        </div>
      </div>
      <TabLinks
        label={t("eventsModule.registrants.title")}
        tabs={[
          { href: link(), label: t("eventsModule.registrants.all"), active: !status },
          ...statuses.filter((item) => item.count > 0 || item.value === status || ["pending", "confirmed", "waitlisted"].includes(item.value))
            .map((item) => ({ href: link(item.value), label: t(`workspace.status.${item.value}`), active: status === item.value, count: item.count })),
        ]}
      />
      <form method="get" className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        {status && <input type="hidden" name="status" value={status} />}
        <Input id="q" name="q" type="search" defaultValue={q} label={t("eventsModule.registrants.search")} />
        <Select id="category" name="category" defaultValue={category ?? "all"} label={t("eventsModule.registrants.category")} options={[{ value: "all", label: t("eventsModule.registrants.allCategories") }, ...categories]} />
        <button type="submit" className={buttonClass("secondary", "h-12")}>{t("workspace.filter")}</button>
      </form>
      {registrants.error ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{t("eventsModule.common.loadError")}</p>
      ) : rows.length === 0 ? (
        <EmptyState icon={Users} title={t("eventsModule.registrants.empty")} description={t("eventsModule.registrants.emptyDescription")} />
      ) : (
        <RegistrantList eventId={event.id} rows={rows} canDecide={["published", "completed"].includes(event.status)} canCheckIn={["published", "completed"].includes(event.status) && isEventDay(event)} />
      )}
      <Pagination page={page} total={rows[0]?.total_count ?? 0} pageSize={PAGE_SIZE} query={{ status, category, q }} path={base} />
    </div>
  );
}
