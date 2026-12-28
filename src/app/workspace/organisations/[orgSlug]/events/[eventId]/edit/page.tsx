import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EventForm } from "@/features/events/components/EventForm";
import { getContactOptions, getManagedEvent } from "@/features/events/queries";
import { getServerTranslations } from "@/i18n/server";
import { INDIA_STATES_AND_UTS } from "@/lib/locations/india-states";
import { withSavedSport } from "@/lib/sports/catalog";
import { getSports } from "@/lib/sports/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return { title: `${t("eventsModule.form.editTitle")} | SportFo` };
}

export default async function EditEventPage({ params }: PageProps<"/workspace/organisations/[orgSlug]/events/[eventId]/edit">) {
  const { options: sportOptions } = await getSports();
  const { orgSlug, eventId } = await params;
  const { org, user, event } = await getManagedEvent(orgSlug, eventId);
  if (!["draft", "rejected", "published"].includes(event.status)) redirect(`/workspace/organisations/${org.slug}/events/${event.id}`);
  const [{ t }, contacts] = await Promise.all([getServerTranslations(), getContactOptions(org.id)]);
  const { event_private: details, ...row } = event;
  const contact = details?.contact_user_id;
  return (
    <div className="flex flex-col gap-6">
      {event.status === "published" && <p className="max-w-3xl rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-900">{t("eventsModule.form.liveNote")}</p>}
      <EventForm
        orgId={org.id} orgSlug={org.slug} sports={withSavedSport(sportOptions, event.sport)} states={INDIA_STATES_AND_UTS} contacts={contacts}
        defaultContact={contact && contacts.some((option) => option.value === contact) ? contact : user.id}
        event={{ ...row, joining_details: details?.joining_details ?? null }}
      />
    </div>
  );
}
