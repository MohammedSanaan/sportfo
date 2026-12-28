import type { Metadata } from "next";
import Link from "next/link";
import { Panel } from "@/components/workspace/Panel";
import { buttonClass } from "@/components/workspace/button-class";
import { EventStateActions } from "@/features/events/components/EventStateActions";
import { categoryRules, feeLabel } from "@/features/events/labels";
import { getManagedEvent } from "@/features/events/queries";
import { getServerTranslations } from "@/i18n/server";
import { formatDateTime } from "@/lib/format-date";

export async function generateMetadata({ params }: PageProps<"/workspace/organisations/[orgSlug]/events/[eventId]">): Promise<Metadata> {
  const { orgSlug, eventId } = await params;
  const { event } = await getManagedEvent(orgSlug, eventId);
  return { title: `${event.title} | SportFo` };
}

export default async function ManagedEventPage({ params }: PageProps<"/workspace/organisations/[orgSlug]/events/[eventId]">) {
  const { orgSlug, eventId } = await params;
  const { org, event, supabase } = await getManagedEvent(orgSlug, eventId);
  const [{ t, locale }, counts, announcements] = await Promise.all([
    getServerTranslations(),
    supabase.rpc("get_event_counts", { p_event: event.id }),
    supabase.from("event_announcements").select("id, title, body, recipients, created_at").eq("event_id", event.id).order("created_at", { ascending: false }).limit(20),
  ]);
  if (counts.error) console.error("get_event_counts failed:", counts.error);
  const countFor = new Map((counts.data ?? []).map((row) => [row.category_id, row]));
  const base = `/workspace/organisations/${org.slug}/events/${event.id}`;
  const isPublic = ["published", "cancelled", "completed"].includes(event.status);
  const note = event.event_private?.review_note;

  return (
    <div className="flex flex-col gap-6">
      <Panel>
        <p className="font-medium text-ink-900">{t(`eventsModule.overview.status.${event.status}`)}</p>
        {["rejected", "removed"].includes(event.status) && note && <p className="mt-1 text-sm text-ink-600">{t("eventsModule.overview.reviewNote", { note })}</p>}
        {event.status === "cancelled" && event.cancel_reason && <p className="mt-1 text-sm text-ink-600">{event.cancel_reason}</p>}
        <div className="mt-5 flex flex-wrap gap-2.5">
          <EventStateActions eventId={event.id} orgSlug={org.slug} status={event.status} hasStarted={new Date(event.starts_at) <= new Date()} wasPublished={event.published_at !== null} />
          {["draft", "rejected", "published"].includes(event.status) && <Link href={`${base}/edit`} className={buttonClass("secondary")}>{t("eventsModule.overview.edit")}</Link>}
          <Link href={`/events/${event.slug}`} className={buttonClass("secondary")}>{t(isPublic ? "eventsModule.overview.viewPublic" : "eventsModule.overview.preview")}</Link>
        </div>
      </Panel>

      <Panel title={t("eventsModule.overview.categories")}>
        <ul className="-my-4 divide-y divide-border-default">
          {event.event_categories.map((category) => {
            const count = countFor.get(category.id);
            return (
              <li key={category.id} className="flex flex-col gap-1 py-4 sm:flex-row sm:justify-between sm:gap-6">
                <div className="min-w-0">
                  <Link href={`${base}/registrations?category=${category.id}`} className="font-medium text-ink-900 hover:text-brand-700 hover:underline">{category.name}</Link>
                  <p className="mt-0.5 text-sm text-ink-500">{categoryRules(t, category)} · {feeLabel(t, category.fee_inr)}</p>
                </div>
                <p className="shrink-0 text-sm text-ink-700 tabular-nums sm:text-right">
                  {category.capacity ? t("eventsModule.overview.confirmedOf", { confirmed: count?.confirmed ?? 0, capacity: category.capacity }) : t("eventsModule.overview.confirmedCount", { confirmed: count?.confirmed ?? 0 })}
                  {Boolean(count?.waitlisted) && <span className="block text-ink-500">{t("eventsModule.overview.waitlisted", { count: count?.waitlisted ?? 0 })}</span>}
                  {Boolean(count?.pending) && <span className="block font-medium text-amber-800">{t("eventsModule.overview.pending", { count: count?.pending ?? 0 })}</span>}
                </p>
              </li>
            );
          })}
        </ul>
      </Panel>

      {event.published_at && (
        <Panel title={t("eventsModule.overview.announcements")}>
          {(announcements.data ?? []).length === 0 ? <p className="text-sm text-ink-500">{t("eventsModule.overview.noAnnouncements")}</p> : (
            <ul className="-my-4 divide-y divide-border-default">
              {announcements.data?.map((item) => (
                <li key={item.id} className="py-4">
                  <p className="font-medium text-ink-900">{item.title}</p>
                  <p className="mt-1 text-sm leading-relaxed break-words whitespace-pre-line text-ink-700">{item.body}</p>
                  <p className="mt-1.5 text-xs text-ink-500">{t("eventsModule.overview.sentTo", { count: item.recipients, date: formatDateTime(item.created_at, locale) })}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </div>
  );
}
