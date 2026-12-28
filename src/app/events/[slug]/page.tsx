import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { BadgeCheck, CalendarDays, Clock, MapPin } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/workspace/PageHeader";
import { ReportButton } from "@/components/workspace/ReportButton";
import { StatusPill } from "@/components/workspace/StatusPill";
import { ToastProvider } from "@/components/workspace/Toaster";
import { buttonClass } from "@/components/workspace/button-class";
import { AskOrganiserButton } from "@/features/events/components/AskOrganiserButton";
import { EventResults } from "@/features/events/components/EventResults";
import { formatWhen, registrationWindow } from "@/features/events/dates";
import { eventJsonLd } from "@/features/events/json-ld";
import { categoryRules, EVENT_ROLES, feeLabel, placeLabel } from "@/features/events/labels";
import { getMyPeople, getPublicEvent } from "@/features/events/queries";
import { effectiveVerification } from "@/features/organisations/verification";
import { getServerTranslations } from "@/i18n/server";
import { getAccess } from "@/lib/access/get-access";
import { formatDateTime, todayInIndia } from "@/lib/format-date";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata({ params }: PageProps<"/events/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const event = await getPublicEvent(slug);
  if (!event) return { title: "Event | SportFo" };
  const isLive = ["published", "completed"].includes(event.status);
  return {
    title: `${event.title} | SportFo`,
    description: event.summary ?? event.description?.slice(0, 160),
    robots: isLive ? undefined : { index: false },
  };
}

export default async function EventPage({ params }: PageProps<"/events/[slug]">) {
  const { slug } = await params;
  const event = await getPublicEvent(slug);
  if (!event) notFound();
  const [{ t, locale }, user, access, supabase, requestHeaders] = await Promise.all([getServerTranslations(), getAuthUser(), getAccess(), createClient(), headers()]);
  const people = user ? await getMyPeople(user.id) : [];
  const [counts, sheets, results, mine] = await Promise.all([
    supabase.rpc("get_event_counts", { p_event: event.id }),
    supabase.from("event_result_sheets").select("*").eq("event_id", event.id),
    supabase.rpc("get_event_results", { p_event: event.id }),
    user
      ? supabase.from("event_registrations").select("id, user_id, category_id, status").eq("event_id", event.id)
          .in("user_id", people.map((person) => person.id)).in("status", ["pending", "confirmed", "waitlisted"])
      : null,
  ]);
  for (const [name, query] of Object.entries({ counts, sheets, results, mine })) if (query?.error) console.error(`event ${name} failed:`, query.error);

  const organiser = event.organisations;
  const isVerified = organiser ? effectiveVerification(organiser, todayInIndia()) === "verified" : false;
  const isTeam = access.organisations.some((org) => org.id === event.org_id && (EVENT_ROLES as readonly string[]).includes(org.role));
  const isPublic = ["published", "cancelled", "completed"].includes(event.status);
  const window = registrationWindow(event);
  const hasEnded = new Date(event.ends_at) < new Date() || event.status === "completed";
  const countFor = new Map((counts.data ?? []).map((row) => [row.category_id, row]));
  const categories = event.event_categories.map((category) => {
    const left = category.capacity === null ? null : Math.max(0, category.capacity - (countFor.get(category.id)?.confirmed ?? 0));
    return { ...category, left };
  });
  const canEnter = window === "open" && (event.waitlist_enabled || categories.some((category) => category.left !== 0));
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "";
  const origin = `${requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
  const registerHref = `/events/${event.slug}/register`;
  const placesText = (left: number | null) =>
    left === null ? t("eventsModule.detail.noLimit") : left === 1 ? t("eventsModule.detail.onePlaceLeft") : left > 0
      ? t("eventsModule.detail.placesLeft", { count: left }) : t(event.waitlist_enabled ? "eventsModule.detail.waitlist" : "eventsModule.detail.full");
  const closedText = event.status === "cancelled" ? "cancelled" : hasEnded ? "finished" : window === "upcoming" ? "notOpen" : "closed";

  return (
    <ToastProvider>
      <Container className="flex flex-col gap-8 py-10 sm:py-14">
        {isPublic && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: eventJsonLd({
                title: event.title, description: event.summary ?? event.description, sport: event.sport, startsAt: event.starts_at, endsAt: event.ends_at,
                status: event.status, isOnline: event.is_online, venueName: event.venue_name, address: event.address, city: event.city, state: event.state,
                url: `${origin}/events/${event.slug}`, organiser: organiser && { name: organiser.name, url: `${origin}/organisations/${organiser.slug}` },
                offers: categories.map((category) => ({ name: category.name, fee: category.fee_inr, available: window === "open" && category.left !== 0 })),
                validFrom: event.registration_opens_at ?? event.published_at,
              }),
            }}
          />
        )}
        {!isPublic && (
          <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
            {isTeam || event.status !== "removed" && event.status !== "rejected" || (mine?.data ?? []).length === 0
              ? t("eventsModule.detail.preview", { status: t(`eventsModule.detail.previewStatus.${event.status}`) })
              : t("eventsModule.detail.onHold")}
          </p>
        )}
        <PageHeader
          title={event.title}
          description={event.summary ?? undefined}
          back={{ href: "/events", label: t("eventsModule.detail.back") }}
          actions={isTeam && organiser && <Link href={`/workspace/organisations/${organiser.slug}/events/${event.id}`} className={buttonClass("secondary")}>{t("eventsModule.detail.manage")}</Link>}
        />

        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:order-2">
            <div className="flex flex-col gap-5 rounded-2xl border border-border-default bg-surface p-5">
              <dl className="flex flex-col gap-4 text-sm">
                {[
                  { icon: CalendarDays, label: t("eventsModule.detail.when"), value: formatWhen(event.starts_at, event.ends_at, locale) },
                  { icon: MapPin, label: t("eventsModule.detail.where"), value: placeLabel(t, event) },
                  ...(window === "open" ? [{ icon: Clock, label: t("eventsModule.detail.registrationCloses"), value: formatDateTime(event.registration_closes_at, locale) }] : []),
                ].map(({ icon: Icon, label, value }) => (
                  <div key={label} className="flex gap-3">
                    <Icon aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" />
                    <div className="min-w-0">
                      <dt className="text-ink-500">{label}</dt>
                      <dd className="mt-0.5 font-medium break-words text-ink-900">{value}</dd>
                    </div>
                  </div>
                ))}
              </dl>
              {(mine?.data ?? []).length > 0 && (
                <ul className="flex flex-col divide-y divide-border-default border-t border-border-default">
                  {mine?.data?.map((registration) => (
                    <li key={registration.id}>
                      <Link href={`/workspace/events/${registration.id}`} className="flex min-h-14 items-center justify-between gap-3 py-2 text-sm font-medium text-brand-700 hover:underline">
                        <span className="min-w-0">
                          {t("eventsModule.detail.registeredFor", {
                            name: people.find((person) => person.id === registration.user_id)?.name ?? "",
                            category: categories.find((category) => category.id === registration.category_id)?.name ?? "",
                          })}
                        </span>
                        <StatusPill status={registration.status} label={t(`workspace.status.${registration.status}`)} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {canEnter ? (
                <div>
                  <Link href={user ? registerHref : `/auth?next=${encodeURIComponent(registerHref)}`} className={buttonClass("primary", "w-full")}>
                    {t(user ? "eventsModule.detail.register" : "eventsModule.detail.signIn")}
                  </Link>
                  <p className="mt-2 text-center text-xs text-ink-500">{t("eventsModule.detail.registerHelp")}</p>
                </div>
              ) : (
                <p className="rounded-xl bg-surface-muted px-4 py-3 text-sm text-ink-600">
                  {window === "open" ? t("eventsModule.detail.full") : t(`eventsModule.detail.${closedText}`, { date: formatDateTime(event.registration_opens_at, locale) })}
                  {event.status === "cancelled" && event.cancel_reason && <span className="mt-1 block">{event.cancel_reason}</span>}
                </p>
              )}
              {isPublic && user && !isTeam && <AskOrganiserButton eventId={event.id} />}
            </div>
            {organiser && (
              <div className="px-1 text-sm">
                <p className="text-ink-600">
                  <Link href={`/organisations/${organiser.slug}`} className="font-semibold text-ink-900 hover:text-brand-700 hover:underline">
                    {t("eventsModule.detail.organiser", { name: organiser.name })}
                  </Link>
                </p>
                <p className="mt-1.5 flex items-center gap-1.5 font-medium text-ink-800">
                  {isVerified && <BadgeCheck aria-hidden className="h-4 w-4 text-emerald-700" />}
                  {t(isVerified ? "eventsModule.detail.organiserVerified" : "eventsModule.detail.organiserNotVerified")}
                </p>
                <p className="mt-1 leading-relaxed text-ink-500">{t(isVerified ? "eventsModule.detail.organiserVerifiedHelp" : "eventsModule.detail.organiserNotVerifiedHelp")}</p>
              </div>
            )}
          </aside>

          <div className="flex min-w-0 flex-col gap-10 lg:order-1">
            <EventResults categories={categories} sheets={sheets.data ?? []} results={results.data ?? []} />
            {event.description && (
              <section>
                <h2 className="text-lg font-semibold tracking-tight">{t("eventsModule.detail.about")}</h2>
                <p className="mt-3 max-w-prose leading-relaxed break-words whitespace-pre-line text-ink-700">{event.description}</p>
                {event.is_online && <p className="mt-3 text-sm text-ink-500">{t("eventsModule.detail.onlineHelp")}</p>}
              </section>
            )}
            <section>
              <h2 className="text-lg font-semibold tracking-tight">{t("eventsModule.detail.categories")}</h2>
              <ul className="mt-3 divide-y divide-border-default border-y border-border-default">
                {categories.map((category) => (
                  <li key={category.id} className="flex items-start justify-between gap-4 py-4">
                    <div className="min-w-0">
                      <p className="font-medium text-ink-900">{category.name}</p>
                      <p className="mt-0.5 text-sm text-ink-500">{categoryRules(t, category)}</p>
                    </div>
                    <div className="shrink-0 text-right text-sm">
                      <p className="font-semibold text-ink-900">{feeLabel(t, category.fee_inr)}</p>
                      {!hasEnded && event.status !== "cancelled" && <p className="mt-0.5 text-ink-500">{placesText(category.left)}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
            {(["eligibility", "rules", "terms"] as const).map((key) => event[key] && (
              <section key={key} id={key} className="scroll-mt-24">
                <h2 className="text-lg font-semibold tracking-tight">{t(`eventsModule.detail.${key}`)}</h2>
                <p className="mt-3 max-w-prose leading-relaxed break-words whitespace-pre-line text-ink-700">{event[key]}</p>
              </section>
            ))}
            {user && isPublic && !isTeam && <div className="-ml-5"><ReportButton entityType="event" entityId={event.id} /></div>}
          </div>
        </div>
      </Container>
    </ToastProvider>
  );
}
