import Link from "next/link";
import { Search, SlidersHorizontal } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { buttonClass } from "@/components/workspace/button-class";
import { getServerTranslations } from "@/i18n/server";
import { INDIA_STATES_AND_UTS } from "@/lib/locations/india-states";
import { getSports } from "@/lib/sports/server";
import { SERVICE_CATEGORIES, toOptions } from "../options";

export interface ServiceFilterValues { q?: string; category?: string; sport?: string; state?: string; city?: string; mode?: string; verified?: string }

/** A plain GET form, so results can be shared, bookmarked and refreshed. */
export async function ServiceFilters({ values }: { values: ServiceFilterValues }) {
  const { options: sportOptions } = await getSports();
  const { t } = await getServerTranslations();
  const active = Object.entries(values).filter(([key, value]) => key !== "q" && value).length;
  // "all" rather than "": the shared Select reserves "" for its placeholder.
  const withAny = (label: string, options: Array<{ value: string; label: string }>) => [{ value: "all", label }, ...options];
  return (
    <form action="/services" className="rounded-2xl border border-border-default bg-surface p-4 sm:p-5">
      <div className="flex gap-2.5">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">{t("servicesModule.browse.search")}</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-500" />
          <input type="search" name="q" defaultValue={values.q} maxLength={100} placeholder={t("servicesModule.browse.search")} className="h-12 w-full rounded-xl border border-border-default bg-surface pr-3 pl-10 text-sm text-ink-900 placeholder:text-ink-500 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none" />
        </label>
        <button type="submit" className={buttonClass("primary", "h-12")}>{t("workspace.search")}</button>
      </div>
      <details className="group mt-3" open={active > 0}>
        <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-lg text-sm font-semibold text-ink-600 hover:text-ink-900 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
          <SlidersHorizontal aria-hidden className="h-4 w-4" />
          {active > 0 ? t("servicesModule.browse.filtersOn", { count: active }) : t("servicesModule.browse.filters")}
        </summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Select id="category" name="category" label={t("servicesModule.form.category")} defaultValue={values.category ?? "all"} options={withAny(t("servicesModule.browse.anyCategory"), toOptions(t, "servicesModule.categories", SERVICE_CATEGORIES))} />
          <Select id="sport" name="sport" label={t("servicesModule.browse.sport")} defaultValue={values.sport ?? "all"} options={withAny(t("servicesModule.browse.anySport"), sportOptions)} />
          <Select id="mode" name="mode" label={t("servicesModule.form.mode")} defaultValue={values.mode ?? "all"} options={withAny(t("servicesModule.browse.anyMode"), toOptions(t, "servicesModule.modes", ["in_person", "online"]))} />
          <Select id="state" name="state" label={t("servicesModule.form.state")} defaultValue={values.state ?? "all"} options={withAny(t("servicesModule.browse.anyState"), INDIA_STATES_AND_UTS)} />
          <Input id="city" name="city" label={t("servicesModule.form.city")} defaultValue={values.city} maxLength={100} />
          <label className="flex min-h-12 cursor-pointer items-center gap-2.5 self-end text-sm font-medium text-ink-800">
            <input type="checkbox" name="verified" value="1" defaultChecked={values.verified === "1"} className="h-4 w-4 accent-brand-600" />
            {t("servicesModule.browse.verifiedOnly")}
          </label>
        </div>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <button type="submit" className={buttonClass("secondary")}>{t("workspace.filter")}</button>
          {active > 0 && <Link href="/services" className={buttonClass("quiet")}>{t("workspace.clearFilters")}</Link>}
        </div>
      </details>
    </form>
  );
}
