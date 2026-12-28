import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { buttonClass } from "@/components/workspace/button-class";
import { getServerTranslations } from "@/i18n/server";
import { INDIA_STATES_AND_UTS } from "@/lib/locations/india-states";
import { getSports } from "@/lib/sports/server";
import { AGE_GROUPS, CLOSING_DAYS, EXPERIENCE_YEARS, hasActiveFilters, hasExtraFilters, type PostingFilters } from "../filters";
import { EMPLOYMENT_TYPES, MODES, OPPORTUNITY_TYPES, type PostingKind } from "../posting";
import { CheckboxField } from "./CheckboxField";

// A plain GET form: works before hydration, and every search has its own URL.
export async function FiltersForm({ kind, filters, signedIn }: { kind: PostingKind; filters: PostingFilters; signedIn: boolean }) {
  const { options: sportOptions } = await getSports();
  const { t } = await getServerTranslations();
  const f = (key: string) => t(`opportunitiesModule.filters.${key}`);
  const isJob = kind === "job";
  const path = isJob ? "/jobs" : "/opportunities";
  // Select can't return to its (disabled) placeholder, so "any" is a real choice.
  const any = (label: string) => ({ value: "any", label });
  return (
    <form action={path} role="search" aria-label={f("label")} className="rounded-2xl border border-border-default bg-surface p-5 sm:p-6">
      {filters.org && <input type="hidden" name="org" value={filters.org} />}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="max-lg:col-span-2">
          <Input id="filter-q" name="q" type="search" label={f("keyword")} placeholder={f("keywordPlaceholder")} defaultValue={filters.q} maxLength={120} />
        </div>
        {isJob ? (
          <Select id="filter-employment" name="employment" label={t("jobsModule.filters.employment")} defaultValue={filters.employment || "any"}
            options={[any(t("jobsModule.filters.anyEmployment")), ...EMPLOYMENT_TYPES.map((value) => ({ value, label: t(`jobsModule.employment.${value}`) }))]} />
        ) : (
          <Select id="filter-type" name="type" label={f("type")} defaultValue={filters.type || "any"}
            options={[any(f("anyType")), ...OPPORTUNITY_TYPES.map((value) => ({ value, label: t(`opportunitiesModule.types.${value}`) }))]} />
        )}
        <Select id="filter-sport" name="sport" label={f("sport")} defaultValue={filters.sport || "any"} options={[any(f("anySport")), ...sportOptions]} />
        <div className="max-lg:col-span-2">
          <Select id="filter-state" name="state" label={f("state")} defaultValue={filters.state || "any"} options={[any(f("anyState")), ...INDIA_STATES_AND_UTS]} />
        </div>
      </div>
      <details open={hasExtraFilters(filters)} className="group mt-3">
        <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 rounded text-sm font-semibold text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 [&::-webkit-details-marker]:hidden">
          {f("more")}
          <ChevronDown aria-hidden className="h-4 w-4 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Input id="filter-city" name="city" label={f("city")} defaultValue={filters.city} maxLength={120} />
          <Select id="filter-mode" name="mode" label={isJob ? t("jobsModule.filters.mode") : f("mode")} defaultValue={filters.mode || "any"}
            options={[any(isJob ? t("jobsModule.filters.anyMode") : f("anyMode")), ...MODES.map((value) => ({ value, label: t(`${isJob ? "jobsModule" : "opportunitiesModule"}.modes.${value}`) }))]} />
          <Select id="filter-closing" name="closing" label={f("deadline")} defaultValue={filters.closing || "any"}
            options={[any(f("anyDeadline")), ...CLOSING_DAYS.map((value) => ({ value, label: f(`days${value}`) }))]} />
          {isJob ? (
            <Select id="filter-experience" name="experience" label={t("jobsModule.filters.experience")} defaultValue={filters.experience || "any"}
              options={[any(t("jobsModule.filters.anyExperience")), ...EXPERIENCE_YEARS.map((value) => ({ value, label: value === "0" ? t("jobsModule.filters.none") : t("jobsModule.filters.years", { years: value }) }))]} />
          ) : (
            <Select id="filter-age" name="age" label={f("age")} defaultValue={filters.age || "any"}
              options={[any(f("anyAge")), ...Object.keys(AGE_GROUPS).map((value) => ({ value, label: f(value) }))]} />
          )}
          <Select id="filter-sort" name="sort" label={f("sort")} defaultValue={filters.sort}
            options={[{ value: "newest", label: f("newest") }, { value: "deadline", label: f("closing") }]} />
          <div className="sm:self-end">
            {!isJob && <CheckboxField name="free" label={f("free")} defaultChecked={filters.free} />}
            {signedIn && <CheckboxField name="forMe" label={f("forMe")} defaultChecked={filters.forMe} />}
          </div>
        </div>
      </details>
      <div className="mt-4 flex flex-wrap gap-2.5">
        <button type="submit" className={buttonClass("primary", "w-full sm:w-auto")}>{f("apply")}</button>
        {hasActiveFilters(filters) && <Link href={path} className={buttonClass("quiet", "w-full sm:w-auto")}>{f("clear")}</Link>}
      </div>
    </form>
  );
}
