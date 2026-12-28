import Link from "next/link";
import { Briefcase, CircleAlert, Trophy } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { ToastProvider } from "@/components/workspace/Toaster";
import { getServerTranslations } from "@/i18n/server";
import { formatDate, todayInIndia } from "@/lib/format-date";
import { formatInr } from "@/lib/format-inr";
import { getSports } from "@/lib/sports/server";
import { getAuthUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";
import { AGE_GROUPS, filtersToQuery, hasActiveFilters, PAGE_SIZE, parseFilters, type RawParams } from "../filters";
import { modeLabel, payLabel, placeLabel } from "../labels";
import { postingHref, type PostingKind } from "../posting";
import { getEligibilityProfile } from "../queries";
import { AlertsDialog } from "./AlertsDialog";
import { FiltersForm } from "./FiltersForm";
import { Pagination } from "./Pagination";

/** The public list behind both /opportunities and /jobs. */
export async function DiscoveryPage({ kind, searchParams }: { kind: PostingKind; searchParams: RawParams }) {
  const filters = parseFilters(searchParams);
  const [{ t, locale }, supabase, user, profile] = await Promise.all([getServerTranslations(), createClient(), getAuthUser(), getEligibilityProfile()]);
  const isJob = kind === "job";
  const path = isJob ? "/jobs" : "/opportunities";
  const strings = isJob ? "jobsModule" : "opportunitiesModule";
  const age = AGE_GROUPS[filters.age];

  const [{ data, error }, { data: alerts }, { data: org }] = await Promise.all([
    supabase.rpc("search_postings", {
      p_kind: kind,
      p_query: filters.q || undefined,
      p_type: filters.type || undefined,
      p_sport: filters.sport || undefined,
      p_state: filters.state || undefined,
      p_city: filters.city || undefined,
      p_mode: filters.mode || undefined,
      p_closing_days: filters.closing ? Number(filters.closing) : undefined,
      p_age_from: age?.[0],
      p_age_to: age?.[1],
      p_free: filters.free,
      p_employment: filters.employment || undefined,
      p_experience: filters.experience ? Number(filters.experience) : undefined,
      p_org: filters.org || undefined,
      p_for_me: filters.forMe && Boolean(user),
      p_sort: filters.sort,
      p_limit: PAGE_SIZE,
      p_offset: (filters.page - 1) * PAGE_SIZE,
    }),
    user ? supabase.from("posting_alerts").select("opportunities, jobs, sports, state").eq("user_id", user.id).maybeSingle() : { data: null },
    filters.org ? supabase.from("organisations").select("name").eq("slug", filters.org).maybeSingle() : { data: null },
  ]);
  if (error) console.error("search_postings failed:", error);
  const rows = data ?? [];
  const total = Number(rows[0]?.total ?? 0);
  const filtered = hasActiveFilters(filters);
  const today = todayInIndia();
  const { options: sportOptions } = await getSports();
  const suggestedSports = (profile?.sports ?? []).filter((sport) => sportOptions.some((option) => option.value === sport)).slice(0, 10);

  return (
    <ToastProvider>
      <Container className="flex flex-col gap-8 py-10 sm:py-14">
        <PageHeader
          title={t(`${strings}.title`)}
          description={t(`${strings}.description`)}
          actions={user ? (
            <AlertsDialog settings={alerts} suggested={{ opportunities: !isJob, jobs: isJob, sports: suggestedSports, state: null }} isMinor={profile?.isMinor ?? false} />
          ) : (
            <Link href={`/auth?next=${encodeURIComponent(path)}`} className={buttonClass("secondary")}>{t("opportunitiesModule.alerts.trigger")}</Link>
          )}
        />
        <FiltersForm key={filtersToQuery(filters)} kind={kind} filters={filters} signedIn={Boolean(user)} />
        {filters.org && org && (
          <p className="text-sm text-ink-600">
            {t("opportunitiesModule.filters.orgNotice", { org: org.name })}{" "}
            <Link href={`${path}${filtersToQuery(filters, { org: "", page: 1 })}`} className="font-semibold text-brand-700 hover:underline">{t("opportunitiesModule.filters.showAll")}</Link>
          </p>
        )}
        {error ? (
          <EmptyState icon={CircleAlert} title={t("opportunitiesModule.list.error")} description={t("opportunitiesModule.list.errorHint")} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={isJob ? Briefcase : Trophy}
            title={t(`${strings}.list.${filtered ? "empty" : "nothingYet"}`)}
            description={t(`opportunitiesModule.list.${filtered ? "emptyHint" : "nothingYetHint"}`)}
            action={filtered || filters.page > 1 ? <Link href={path} className={buttonClass("secondary")}>{t("opportunitiesModule.filters.clear")}</Link> : undefined}
          />
        ) : (
          <section aria-label={t(`${strings}.title`)} className="flex flex-col gap-4">
            <p className="text-sm text-ink-500">{total === 1 ? t("opportunitiesModule.list.countOne") : t("opportunitiesModule.list.count", { count: total })}</p>
            <ul className="divide-y divide-border-default overflow-hidden rounded-2xl border border-border-default bg-surface">
              {rows.map((row) => {
                const posting = { ...row, kind };
                const facts = [isJob ? row.employment_type && t(`jobsModule.employment.${row.employment_type}`) : t(`opportunitiesModule.types.${row.type}`),
                  row.sport, placeLabel(t, posting), row.mode === "hybrid" && modeLabel(t, posting)].filter(Boolean);
                const money = isJob ? payLabel(t, row) : row.fee_amount > 0 ? t("opportunitiesModule.list.fee", { amount: formatInr(row.fee_amount) }) : t("opportunitiesModule.list.free");
                return (
                  <li key={row.id} className="relative p-5 transition-colors hover:bg-surface-muted has-focus-visible:bg-surface-muted sm:px-6">
                    <div className="flex flex-col gap-x-8 gap-y-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <h2 className="text-base font-semibold break-words text-ink-900">
                          <Link href={postingHref(kind, row.slug)} className="rounded after:absolute after:inset-0">{row.title}</Link>
                        </h2>
                        <p className="mt-1 text-sm break-words text-ink-700">{row.org_name}</p>
                        <p className="mt-1 text-sm break-words text-ink-500">{facts.join(" · ")}</p>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-x-3 text-sm sm:flex-col sm:items-end sm:gap-y-1">
                        <span className={row.deadline === today ? "font-semibold text-amber-800" : "font-medium text-ink-700"}>
                          {row.deadline === today ? t("opportunitiesModule.list.closesToday") : t("opportunitiesModule.list.applyBy", { date: formatDate(row.deadline, locale) })}
                        </span>
                        {money && <span className="text-ink-500">{money}</span>}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <Pagination page={filters.page} pageCount={Math.ceil(total / PAGE_SIZE)} hrefFor={(page) => `${path}${filtersToQuery(filters, { page })}`} />
          </section>
        )}
      </Container>
    </ToastProvider>
  );
}
