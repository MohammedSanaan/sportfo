import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, CalendarDays } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { buttonClass } from "@/components/workspace/button-class";
import { DateBlock } from "@/features/events/components/DateBlock";
import { Pagination } from "@/features/events/components/Pagination";
import { formatDayRange, registrationWindow } from "@/features/events/dates";
import { feeLabel, first, PAGE_SIZE, pageNumber } from "@/features/events/labels";
import { getServerTranslations } from "@/i18n/server";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format-date";
import { formatInr } from "@/lib/format-inr";
import { INDIA_STATES_AND_UTS } from "@/lib/locations/india-states";
import { getSports } from "@/lib/sports/server";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerTranslations();
  return { title: t("eventsModule.discover.metaTitle"), description: t("eventsModule.discover.metaDescription") };
}

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
// "all" is how the filter form says "no filter"; a disabled empty option can't be chosen again.
const chosen = (value: string) => (value && value !== "all" ? value : undefined);

export default async function EventsPage({ searchParams }: PageProps<"/events">) {
  const { options: sportOptions } = await getSports();
  const [{ t, locale }, params, user, supabase] = await Promise.all([getServerTranslations(), searchParams, getAuthUser(), createClient()]);
  const age = Number.parseInt(first(params.age), 10);
  const filters = {
    q: first(params.q).slice(0, 100) || undefined,
    sport: chosen(first(params.sport)),
    state: chosen(first(params.state)),
    city: first(params.city).slice(0, 80) || undefined,
    from: isDate(first(params.from)) ? first(params.from) : undefined,
    to: isDate(first(params.to)) ? first(params.to) : undefined,
    age: age >= 3 && age <= 100 ? String(age) : undefined,
    gender: ["female", "male"].includes(first(params.gender)) ? first(params.gender) : undefined,
    org: first(params.org) || undefined,
    open: first(params.open) === "1" ? "1" : undefined,
    when: first(params.when) === "past" ? "past" : undefined,
  };
  const page = pageNumber(params.page);
  const { data, error } = await supabase.rpc("search_events", {
    p_query: filters.q, p_sport: filters.sport, p_state: filters.state, p_city: filters.city, p_from: filters.from, p_to: filters.to,
    p_age: filters.age ? Number(filters.age) : undefined, p_gender: filters.gender, p_org: filters.org,
    p_open_only: Boolean(filters.open), p_past: filters.when === "past", p_limit: PAGE_SIZE, p_offset: (page - 1) * PAGE_SIZE,
  });
  if (error) console.error("search_events failed:", error);
  const events = data ?? [];
  const total = events[0]?.total_count ?? 0;
  const isFiltered = Object.values(filters).some(Boolean);
  const hasMoreFilters = Boolean(filters.city || filters.from || filters.to || filters.age || filters.gender || filters.open || filters.when);

  return (
    <Container className="flex flex-col gap-8 py-10 sm:py-14">
      <PageHeader
        title={t("eventsModule.discover.title")}
        description={t("eventsModule.discover.description")}
        actions={user && <Link href="/workspace/events" className={buttonClass("secondary")}>{t("eventsModule.discover.myRegistrations")}</Link>}
      />

      <form method="get" className="flex flex-col gap-4 rounded-2xl border border-border-default bg-surface p-5 sm:p-6">
        {filters.org && <input type="hidden" name="org" value={filters.org} />}
        <div className="grid gap-4 md:grid-cols-[2fr_1fr_1fr_auto] md:items-end">
          <Input id="q" name="q" type="search" defaultValue={filters.q} label={t("eventsModule.discover.keyword")} placeholder={t("eventsModule.discover.keywordPlaceholder")} />
          <Select id="sport" name="sport" defaultValue={filters.sport ?? "all"} label={t("eventsModule.discover.sport")} options={[{ value: "all", label: t("eventsModule.discover.allSports") }, ...sportOptions]} />
          <Select id="state" name="state" defaultValue={filters.state ?? "all"} label={t("eventsModule.discover.state")} options={[{ value: "all", label: t("eventsModule.discover.allStates") }, ...INDIA_STATES_AND_UTS]} />
          <button type="submit" className={buttonClass("primary", "h-12")}>{t("eventsModule.discover.apply")}</button>
        </div>
        <details open={hasMoreFilters} className="group">
          <summary className="flex min-h-11 w-fit cursor-pointer items-center rounded text-sm font-semibold text-brand-700">{t("eventsModule.discover.more")}</summary>
          <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Input id="city" name="city" defaultValue={filters.city} label={t("eventsModule.discover.city")} />
            <Input id="from" name="from" type="date" defaultValue={filters.from} label={t("eventsModule.discover.from")} />
            <Input id="to" name="to" type="date" defaultValue={filters.to} label={t("eventsModule.discover.to")} />
            <Input id="age" name="age" type="number" inputMode="numeric" min={3} max={100} defaultValue={filters.age} label={t("eventsModule.discover.age")} />
            <Select
              id="gender" name="gender" defaultValue={filters.gender ?? "all"} label={t("eventsModule.discover.gender")}
              options={[{ value: "all", label: t("eventsModule.discover.anyGender") }, ...["female", "male"].map((value) => ({ value, label: t(`eventsModule.common.gender.${value}`) }))]}
            />
            <Select
              id="when" name="when" defaultValue={filters.when ?? "upcoming"} label={t("eventsModule.discover.when")}
              options={["upcoming", "past"].map((value) => ({ value, label: t(`eventsModule.discover.${value}`) }))}
            />
            <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-ink-800">
              <input type="checkbox" name="open" value="1" defaultChecked={Boolean(filters.open)} className="h-5 w-5 accent-brand-600" />
              {t("eventsModule.discover.openOnly")}
            </label>
          </div>
        </details>
      </form>

      <section aria-label={t("eventsModule.discover.title")} className="flex flex-col gap-4">
        {(isFiltered || total > 0) && (
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 text-sm text-ink-500">
            <p>
              {total === 1 ? t("eventsModule.discover.resultsOne") : t("eventsModule.discover.results", { count: total })}
              {filters.org && ` · ${events[0]?.org_name ?? t("eventsModule.discover.byOrganiser")}`}
            </p>
            {isFiltered && <Link href="/events" className={buttonClass("quiet", "-mr-3 px-3")}>{t("workspace.clearFilters")}</Link>}
          </div>
        )}
        {error ? (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{t("eventsModule.common.loadError")}</p>
        ) : events.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title={t(isFiltered ? "eventsModule.discover.empty" : "eventsModule.discover.nothingYet")}
            description={t(isFiltered ? "eventsModule.discover.emptyDescription" : "eventsModule.discover.nothingYetDescription")}
          />
        ) : (
          <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
            {events.map((event) => {
              const window = filters.when === "past" ? "past" : registrationWindow(event);
              const fee = event.max_fee === 0 ? feeLabel(t, 0) : event.min_fee === event.max_fee ? formatInr(event.max_fee)
                : event.min_fee === 0 ? t("eventsModule.common.upTo", { amount: formatInr(event.max_fee) }) : t("eventsModule.common.from", { amount: formatInr(event.min_fee) });
              return (
                <li key={event.id} className="relative flex gap-4 p-4 transition-colors hover:bg-surface-muted sm:gap-5 sm:p-5">
                  <DateBlock iso={event.starts_at} locale={locale} />
                  <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold text-pretty text-ink-900">
                        <Link href={`/events/${event.slug}`} className="after:absolute after:inset-0">{event.title}</Link>
                      </h2>
                      <p className="mt-1 text-sm text-ink-600">
                        {[event.sport, formatDayRange(event.starts_at, event.ends_at, locale), event.is_online ? t("eventsModule.common.online") : [event.city, event.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
                      </p>
                      <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-500">
                        <span className="min-w-0 truncate">{event.org_name}</span>
                        {event.org_verified && (
                          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-emerald-800">
                            <BadgeCheck aria-hidden className="h-4 w-4" />{t("workspace.verified")}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-baseline gap-x-3 text-sm sm:flex-col sm:items-end sm:gap-1">
                      <span className="font-semibold text-ink-900">{fee}</span>
                      <span className={cn(window === "open" ? "text-emerald-800" : "text-ink-500")}>
                        {t(`eventsModule.discover.state_${window}`, { date: formatDate(event.registration_opens_at, locale) })}
                      </span>
                      {window === "open" && <span className="text-ink-500">{t("eventsModule.discover.closes", { date: formatDate(event.registration_closes_at, locale) })}</span>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <Pagination page={page} total={total} pageSize={PAGE_SIZE} query={filters} path="/events" />
      </section>
    </Container>
  );
}
