import { PageHeader } from "@/components/workspace/PageHeader";
import { StatusPill } from "@/components/workspace/StatusPill";
import { formatWhen } from "@/features/events/dates";
import { getManagedEvent } from "@/features/events/queries";
import { OrgTabs } from "@/features/organisations/components/OrgTabs";
import { getServerTranslations } from "@/i18n/server";

export default async function ManagedEventLayout({ children, params }: LayoutProps<"/workspace/organisations/[orgSlug]/events/[eventId]">) {
  const { orgSlug, eventId } = await params;
  const { org, event } = await getManagedEvent(orgSlug, eventId);
  const { t, locale } = await getServerTranslations();
  const base = `/workspace/organisations/${org.slug}/events/${event.id}`;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={event.title}
        description={`${event.sport} · ${formatWhen(event.starts_at, event.ends_at, locale)}`}
        back={{ href: `/workspace/organisations/${org.slug}/events`, label: t("eventsModule.manage.back") }}
        actions={<StatusPill status={event.status} label={t(`workspace.status.${event.status}`)} />}
      />
      <OrgTabs
        label={t("eventsModule.manage.tabsLabel")}
        tabs={["overview", "registrations", "results"].map((tab) => ({ href: tab === "overview" ? base : `${base}/${tab}`, label: t(`eventsModule.manage.${tab}`) }))}
      />
      {children}
    </div>
  );
}
