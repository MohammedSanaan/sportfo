import type { Metadata } from "next";
import { PageHeader } from "@/components/workspace/PageHeader";
import { EventForm } from "@/features/events/components/EventForm";
import { EVENT_ROLES } from "@/features/events/labels";
import { getContactOptions } from "@/features/events/queries";
import { requireOrg } from "@/features/organisations/get-org";
import { getServerTranslations } from "@/i18n/server";
import { INDIA_STATES_AND_UTS } from "@/lib/locations/india-states";
import { getSports } from "@/lib/sports/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return { title: `${t("eventsModule.form.newTitle")} | SportFo` };
}

export default async function NewEventPage({ params }: PageProps<"/workspace/organisations/[orgSlug]/events/new">) {
  const { options: sportOptions } = await getSports();
  const { orgSlug } = await params;
  const { org, user } = await requireOrg(orgSlug, [...EVENT_ROLES]);
  const [{ t }, contacts] = await Promise.all([getServerTranslations(), getContactOptions(org.id)]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("eventsModule.form.newTitle")}
        description={t("eventsModule.form.newDescription")}
        back={{ href: `/workspace/organisations/${org.slug}/events`, label: t("eventsModule.manage.back") }}
      />
      <EventForm orgId={org.id} orgSlug={org.slug} sports={sportOptions} states={INDIA_STATES_AND_UTS} contacts={contacts} defaultContact={user.id} />
    </div>
  );
}
