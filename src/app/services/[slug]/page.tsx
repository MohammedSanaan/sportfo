import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, ChevronLeft, Star } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Panel } from "@/components/workspace/Panel";
import { ReportButton } from "@/components/workspace/ReportButton";
import { StatusPill } from "@/components/workspace/StatusPill";
import { ToastProvider } from "@/components/workspace/Toaster";
import { buttonClass } from "@/components/workspace/button-class";
import { RequestDialog } from "@/features/services/components/RequestDialog";
import { placeLabel, priceLabel } from "@/features/services/labels";
import { WEEKDAYS } from "@/features/services/options";
import { groupSlots } from "@/features/services/slots";
import { getServerTranslations } from "@/i18n/server";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate } from "@/lib/format-date";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";

const getListing = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("service_listings").select("*").eq("slug", slug).maybeSingle();
  if (error) throw new Error(`Loading service failed: ${error.message}`);
  return data;
});

export async function generateMetadata({ params }: PageProps<"/services/[slug]">): Promise<Metadata> {
  const listing = await getListing((await params).slug);
  if (!listing) return { title: "Service not found | SportFo" };
  return {
    title: `${listing.title} | SportFo`,
    description: listing.scope.slice(0, 160),
    robots: listing.status === "published" ? undefined : { index: false },
  };
}

export default async function ServicePage({ params }: PageProps<"/services/[slug]">) {
  const { slug } = await params;
  const listing = await getListing(slug);
  if (!listing) notFound();
  const [{ t, locale }, supabase, user] = await Promise.all([getServerTranslations(), createClient(), getAuthUser()]);
  const isOwner = user?.id === listing.provider_id;
  const isLive = listing.status === "published";
  const canRequest = isLive && !isOwner;

  const [hours, credentials, feedback, ratings, slots, links] = await Promise.all([
    supabase.from("service_availability").select("weekday, start_time, end_time").eq("listing_id", listing.id).order("start_time"),
    supabase.from("service_credentials").select("*").eq("user_id", listing.provider_id).eq("status", "verified").order("created_at"),
    supabase.from("service_feedback").select("id, rating, comment, created_at").eq("listing_id", listing.id).eq("status", "published").order("created_at", { ascending: false }).limit(10),
    supabase.from("service_feedback").select("rating").eq("provider_id", listing.provider_id).eq("status", "published").limit(1000),
    canRequest && user ? supabase.rpc("service_open_slots", { p_listing: listing.id }) : null,
    canRequest && user ? supabase.from("guardian_links").select("child_user_id").eq("guardian_user_id", user.id).eq("status", "verified") : null,
  ]);
  for (const result of [hours, credentials, feedback, ratings, slots, links]) if (result?.error) console.error("Loading service details failed:", result.error);

  const children = await getMemberCards(supabase, (links?.data ?? []).map((link) => link.child_user_id));
  const people = [
    { value: user?.id ?? "", label: t("servicesModule.request.myself") },
    ...[...children.values()].filter((child) => child.isJunior).map((child) => ({ value: child.userId, label: child.displayName })),
  ];
  const scores = (ratings.data ?? []).map((row) => row.rating);
  const average = scores.length > 0 ? Math.round((scores.reduce((sum, value) => sum + value, 0) / scores.length) * 10) / 10 : null;
  const hoursByDay = WEEKDAYS.map((day) => ({ day, ranges: (hours.data ?? []).filter((row) => row.weekday === day) })).filter(({ ranges }) => ranges.length > 0);

  return (
    <ToastProvider>
      <Container className="flex flex-col gap-8 py-10 sm:py-14">
        <div className="flex flex-col gap-4">
          <Link href="/services" className="-ml-1 inline-flex min-h-8 w-fit items-center gap-1 rounded text-sm font-medium text-ink-500 hover:text-brand-700">
            <ChevronLeft aria-hidden className="h-4 w-4" />{t("servicesModule.browse.title")}
          </Link>
          {!isLive && (
            <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl border border-border-default bg-surface px-5 py-4 text-sm text-ink-600">
              <StatusPill status={listing.status} label={t(`workspace.status.${listing.status}`)} />
              {t(isOwner ? "servicesModule.detail.notLiveOwner" : "servicesModule.detail.notLiveStaff")}
            </div>
          )}
          <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-balance text-ink-900 sm:text-4xl">{listing.title}</h1>
          <p className="text-base text-ink-600">{listing.provider_name}</p>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-500">
            <span>{t(`servicesModule.categories.${listing.category}`)}</span><span aria-hidden>·</span><span>{placeLabel(t, listing)}</span>
            {average !== null && (
              <><span aria-hidden>·</span>
              <span className="flex items-center gap-1 text-ink-600"><Star aria-hidden className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />{t("servicesModule.ratingCount", { rating: average, count: scores.length })}</span></>
            )}
          </p>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem] lg:gap-8">
          <aside className="flex flex-col gap-4 rounded-2xl border border-border-default bg-surface p-5 sm:p-6 lg:sticky lg:top-24 lg:order-2">
            <div>
              <p className="text-2xl font-bold tracking-tight text-ink-900 tabular-nums">{priceLabel(t, listing.price_inr, listing.price_unit)}</p>
              <p className="mt-1 text-sm text-ink-500">{t("servicesModule.detail.sessionLength", { length: t("servicesModule.minutes", { count: listing.duration_minutes }) })}</p>
            </div>
            {canRequest && (user ? (
              <RequestDialog listingId={listing.id} days={groupSlots((slots?.data ?? []).map((slot) => slot.starts_at))} sports={listing.sports} people={people} />
            ) : (
              <Link href={`/auth?next=${encodeURIComponent(`/services/${listing.slug}`)}`} className={buttonClass("primary", "w-full")}>{t("servicesModule.detail.signIn")}</Link>
            ))}
            {isOwner && listing.status !== "in_review" && listing.status !== "archived" && (
              <Link href={`/workspace/services/${listing.id}/edit`} className={buttonClass("secondary", "w-full")}>{t("servicesModule.listings.edit")}</Link>
            )}
            {canRequest && <p className="text-sm leading-relaxed text-ink-500">{t("servicesModule.detail.notBooking")}</p>}
          </aside>

          <div className="flex min-w-0 flex-col gap-6 lg:order-1">
            <Panel title={t("servicesModule.detail.about")}>
              <p className="text-[15px] leading-relaxed break-words whitespace-pre-line text-ink-700">{listing.description}</p>
              <h3 className="mt-6 text-sm font-semibold text-ink-900">{t("servicesModule.detail.included")}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed break-words whitespace-pre-line text-ink-700">{listing.scope}</p>
              <dl className="mt-6 grid gap-4 border-t border-border-default pt-5 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-ink-500">{t("servicesModule.form.ageGroups")}</dt>
                  <dd className="mt-0.5 text-sm font-medium text-ink-900">{listing.age_groups.map((group) => t(`servicesModule.ageGroups.${group}`)).join(", ")}</dd>
                </div>
                <div>
                  <dt className="text-sm text-ink-500">{t("servicesModule.form.sports")}</dt>
                  <dd className="mt-0.5 text-sm font-medium text-ink-900">{listing.sports.length > 0 ? listing.sports.join(", ") : t("servicesModule.detail.allSports")}</dd>
                </div>
              </dl>
            </Panel>

            <Panel title={t("servicesModule.detail.credentials")} description={t("servicesModule.detail.credentialsHelp")}>
              {credentials.data && credentials.data.length > 0 ? (
                <ul className="divide-y divide-border-default">
                  {credentials.data.map((credential) => (
                    <li key={credential.id} className="flex gap-3 py-4 first:pt-0 last:pb-0">
                      <BadgeCheck aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                      <div className="min-w-0 text-sm">
                        <p className="font-semibold text-ink-900">{credential.qualification}</p>
                        <p className="mt-0.5 text-ink-600">{[credential.issuer, credential.issued_year].filter(Boolean).join(", ")}</p>
                        {credential.scope && <p className="mt-1 text-ink-500">{credential.scope}</p>}
                        {credential.years_experience !== null && <p className="mt-1 text-ink-500">{t("servicesModule.credentials.yearsStated", { count: credential.years_experience })}</p>}
                        {credential.verified_until && <p className="mt-1 text-ink-500">{t("servicesModule.credentials.until", { date: formatDate(credential.verified_until, locale) })}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-ink-600">{t("servicesModule.detail.noCredentials")}</p>}
            </Panel>

            <Panel title={t("servicesModule.detail.hours")} description={t("servicesModule.request.zone")}>
              {hoursByDay.length > 0 ? (
                <dl className="divide-y divide-border-default">
                  {hoursByDay.map(({ day, ranges }) => (
                    <div key={day} className="flex justify-between gap-4 py-2.5 text-sm first:pt-0 last:pb-0">
                      <dt className="text-ink-600">{t(`servicesModule.weekdays.${day}`)}</dt>
                      <dd className="text-right text-ink-900 tabular-nums">{ranges.map((range) => `${range.start_time.slice(0, 5)}–${range.end_time.slice(0, 5)}`).join(", ")}</dd>
                    </div>
                  ))}
                </dl>
              ) : <p className="text-sm text-ink-600">{t("servicesModule.detail.noHours")}</p>}
            </Panel>

            <Panel title={t("servicesModule.detail.terms")}>
              <h3 className="text-sm font-semibold text-ink-900">{t("servicesModule.terms.cancellation")}</h3>
              <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-ink-600">{listing.cancellation_terms}</p>
              <h3 className="mt-4 text-sm font-semibold text-ink-900">{t("servicesModule.terms.refund")}</h3>
              <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-ink-600">{listing.refund_terms}</p>
            </Panel>

            {feedback.data && feedback.data.length > 0 && (
              <Panel title={t("servicesModule.detail.feedback")} description={t("servicesModule.detail.feedbackHelp")}>
                <ul className="divide-y divide-border-default">
                  {feedback.data.map((item) => (
                    <li key={item.id} className="py-4 first:pt-0 last:pb-0">
                      <p className="flex items-center gap-2 text-sm font-semibold text-ink-900">
                        <span className="flex items-center gap-1"><Star aria-hidden className="h-4 w-4 fill-amber-500 text-amber-500" />{t("servicesModule.feedback.outOf", { rating: item.rating })}</span>
                        <span className="font-normal text-ink-500">{formatDate(item.created_at, locale)}</span>
                      </p>
                      {item.comment && <p className="mt-1.5 text-sm leading-relaxed break-words whitespace-pre-line text-ink-700">{item.comment}</p>}
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
            {user && !isOwner && <div><ReportButton entityType="service" entityId={listing.id} /></div>}
          </div>
        </div>
      </Container>
    </ToastProvider>
  );
}
