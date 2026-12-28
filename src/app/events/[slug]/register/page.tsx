import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarX } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { ToastProvider } from "@/components/workspace/Toaster";
import { buttonClass } from "@/components/workspace/button-class";
import { RegisterForm } from "@/features/events/components/RegisterForm";
import { formatWhen, registrationWindow } from "@/features/events/dates";
import { categoryRules, feeLabel, placeLabel } from "@/features/events/labels";
import { getMyPeople, getPublicEvent } from "@/features/events/queries";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return { title: t("eventsModule.register.metaTitle"), robots: { index: false } };
}

export default async function RegisterPage({ params }: PageProps<"/events/[slug]/register">) {
  const { slug } = await params;
  const { user, supabase } = await requireUser(`/events/${slug}/register`);
  const event = await getPublicEvent(slug);
  if (!event) notFound();
  const [{ t, locale }, people, counts] = await Promise.all([
    getServerTranslations(), getMyPeople(user.id), supabase.rpc("get_event_counts", { p_event: event.id }),
  ]);
  if (counts.error) console.error("get_event_counts failed:", counts.error);
  const confirmed = new Map((counts.data ?? []).map((row) => [row.category_id, row.confirmed]));

  return (
    <ToastProvider>
      <Container className="py-10 sm:py-14">
        <div className="flex max-w-2xl flex-col gap-8">
        <PageHeader
          title={t("eventsModule.register.title", { event: event.title })}
          description={`${formatWhen(event.starts_at, event.ends_at, locale)} · ${placeLabel(t, event)}`}
          back={{ href: `/events/${event.slug}`, label: t("eventsModule.register.back") }}
        />
        {registrationWindow(event) === "open" ? (
          <RegisterForm
            eventSlug={event.slug}
            termsVersion={event.terms_version}
            people={people}
            categories={event.event_categories.map((category) => {
              const isFull = category.capacity !== null && (confirmed.get(category.id) ?? 0) >= category.capacity;
              return {
                id: category.id, name: category.name, rules: categoryRules(t, category), fee: category.fee_inr, feeText: feeLabel(t, category.fee_inr),
                isFull, isClosed: isFull && !event.waitlist_enabled,
              };
            })}
          />
        ) : (
          <EmptyState icon={CalendarX} title={t("eventsModule.register.allRegistered")} action={<Link href="/events" className={buttonClass("secondary")}>{t("eventsModule.mine.find")}</Link>} />
        )}
        </div>
      </Container>
    </ToastProvider>
  );
}
