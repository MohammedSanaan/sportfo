import type { Metadata } from "next";
import Link from "next/link";
import { SearchX, ShieldCheck } from "lucide-react";
import { AthleteAvatar } from "@/components/ui/AthleteAvatar";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { buttonClass } from "@/components/workspace/button-class";
import { Pager } from "@/features/talent/components/Pager";
import { SearchForm, type SearchValues } from "@/features/talent/components/SearchForm";
import { ScoutTabs } from "@/features/talent/components/Tabs";
import { AGE_BANDS, AVAILABILITY, PAGE_SIZE, PURPOSES, oneOf, pageNumber } from "@/features/talent/constants";
import { competitionLevel, scoutingOrganisations } from "@/features/talent/data";
import { getTalentStrings } from "@/features/talent/strings-server";
import { hasPlatformRole, requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate } from "@/lib/format-date";
import { getSports } from "@/lib/sports/server";

export const metadata: Metadata = { title: "Find athletes | SportFo" };

export default async function TalentSearchPage({ searchParams }: PageProps<"/workspace/talent">) {
  const { access, supabase } = await requireUser("/workspace/talent");
  const { t, m, locale } = await getTalentStrings();
  const query = await searchParams;
  const read = (key: string) => { const value = query[key]; return typeof value === "string" && value !== "any" ? value : ""; };
  const organisations = scoutingOrganisations(access);
  const isScout = hasPlatformRole(access, "scout");

  if (!isScout && !organisations.length) {
    return (
      <>
        <PageHeader title={m("search.title")} description={m("search.description")} />
        <ScoutTabs active="search" access={access} m={m} />
        <EmptyState icon={ShieldCheck} title={m("search.locked")} description={m("search.lockedHint")} action={<>
          <Link href="/workspace/talent/access" className={buttonClass()}>{m("access.apply")}</Link>
          {access.registrations.includes("athlete") && <Link href="/workspace/talent/me" className={buttonClass("secondary")}>{m("me.open")}</Link>}
        </>} />
      </>
    );
  }

  const identities = [...(isScout ? [{ value: "me", label: m("search.asMe") }] : []), ...organisations.map((org) => ({ value: org.slug, label: org.name }))];
  const as = identities.some((identity) => identity.value === read("as")) ? read("as") : identities[0].value;
  const org = organisations.find((item) => item.slug === as);
  const values: SearchValues = {
    as, purpose: oneOf(PURPOSES, read("purpose")) ?? "", sport: read("sport"), category: read("category"), state: read("state"), level: read("level"),
    age: oneOf(AGE_BANDS, read("age")) ?? "", availability: oneOf(AVAILABILITY, read("availability")) ?? "", verified: read("verified") === "1" ? "1" : "", sort: read("sort") === "name" ? "name" : "",
  };
  const page = pageNumber(query.page);

  let results = null;
  let people = new Map();
  let message: string | null = null;
  if (values.purpose) {
    // Legacy records may lack a stored category, so a category also matches by its sports.
    const sports = values.sport ? [values.sport] : values.category ? (await getSports()).catalog.filter((item) => item.categories.some((category) => category === values.category)).map((item) => item.sport) : undefined;
    const { data, error } = await supabase.rpc("search_talent", {
      p_purpose: values.purpose, p_org: org?.id, p_sports: sports, p_category: values.sport ? undefined : values.category || undefined, p_state: values.state || undefined,
      p_level: values.level || undefined, p_age_band: values.age || undefined, p_availability: values.availability || undefined, p_verified_only: values.verified === "1",
      p_sort: values.sort || "recent", p_limit: PAGE_SIZE, p_offset: (page - 1) * PAGE_SIZE,
    });
    if (error) {
      console.error("search_talent failed:", error);
      message = error.code === "P0001" || error.code === "42501" ? error.message : m("errors.load");
    } else {
      results = data;
      people = await getMemberCards(supabase, data.map((row) => row.athlete_user_id));
    }
  }
  const params = { ...values };
  const sortHref = (sort: string) => `/workspace/talent?${new URLSearchParams(Object.entries({ ...params, sort }).filter(([, value]) => value))}`;
  const total = Number(results?.[0]?.total_count ?? 0);

  return (
    <>
      <PageHeader title={m("search.title")} description={m("search.description")} />
      <ScoutTabs active="search" access={access} m={m} />
      <Panel><SearchForm key={JSON.stringify(values)} values={values} identities={identities} showJuniorAges={isScout} /></Panel>
      {!isScout && <p className="text-sm leading-relaxed text-ink-500">{m("search.adultsOnly")} <Link href="/workspace/talent/access" className="font-semibold text-brand-700 hover:underline">{m("access.apply")}</Link></p>}
      {message && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{message}</p>}
      {results && (results.length ? (
        <section aria-labelledby="results-title" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
            <h2 id="results-title" className="text-lg font-semibold tracking-tight text-ink-900">{m(total === 1 ? "search.oneResult" : "search.results", { count: total })}</h2>
            <p className="flex items-center text-sm text-ink-500">{m("search.sort")}
              {(["", "name"] as const).map((sort) => <Link prefetch={false} key={sort} href={sortHref(sort)} aria-current={values.sort === sort ? "true" : undefined} className="inline-flex min-h-11 items-center rounded px-2 font-semibold text-ink-600 hover:text-brand-700 aria-[current=true]:text-brand-700">{m(sort ? "search.sortName" : "search.sortRecent")}</Link>)}
            </p>
          </div>
          <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
            {results.map((row) => {
              const card = people.get(row.athlete_user_id);
              return (
                <li key={row.athlete_user_id}>
                  <Link prefetch={false} href={`/workspace/talent/athletes/${row.athlete_user_id}?${new URLSearchParams({ purpose: values.purpose, as })}`} className="flex items-start gap-4 px-5 py-4 hover:bg-surface-muted">
                    <AthleteAvatar fullName={card?.displayName ?? null} photoUrl={card?.photoUrl} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="text-[15px] font-semibold text-ink-900">{card?.displayName ?? m("person")}</span>
                        {row.verified_results > 0 && <StatusPill status="verified" label={m(row.verified_results === 1 ? "search.oneVerified" : "search.manyVerified", { count: row.verified_results })} />}</span>
                      <span className="mt-0.5 block text-sm leading-relaxed text-ink-600">{[row.sport, row.discipline, competitionLevel(row.competition_level), row.age_band && m(`ageBands.${row.age_band}`), [row.city, row.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}</span>
                      {row.availability.length > 0 && <span className="mt-0.5 block text-sm text-ink-500">{m("search.openTo", { list: row.availability.map((value) => m(`availability.${value}`)).join(", ") })}</span>}
                    </span>
                    <span className="hidden shrink-0 text-sm text-ink-500 sm:block">{m("search.updated", { date: formatDate(row.updated_at, locale) })}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <Pager page={page} total={total} size={PAGE_SIZE} path="/workspace/talent" params={params} />
          <p className="text-sm leading-relaxed text-ink-500">{m("search.orderNote")}</p>
        </section>
      ) : <EmptyState icon={SearchX} title={m("search.none")} description={m("search.noneHint")} action={<Link href={`/workspace/talent?purpose=${values.purpose}&as=${as}`} className={buttonClass("secondary")}>{t("workspace.clearFilters")}</Link>} />)}
    </>
  );
}
