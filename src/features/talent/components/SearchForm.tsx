"use client";

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Select } from "@/components/ui/Select";
import { buttonClass } from "@/components/workspace/button-class";
import { COMPETITION_LEVELS } from "@/lib/athlete-options";
import { INDIA_STATES_AND_UTS } from "@/lib/locations/india-states";
import { SPORT_CATEGORIES } from "@/lib/sports/catalog";
import { useSports } from "@/lib/sports/SportsProvider";
import { AGE_BANDS, AVAILABILITY, PURPOSES } from "../constants";
import { useTalentStrings } from "../use-talent-strings";
import { Choice } from "./fields";

export interface SearchValues { as: string; purpose: string; sport: string; category: string; state: string; level: string; age: string; availability: string; verified: string; sort: string }

/** Plain GET form: every search is a link that can be bookmarked or shared. */
export function SearchForm({ values, identities, showJuniorAges }: { values: SearchValues; identities: { value: string; label: string }[]; showJuniorAges: boolean }) {
  const { catalog, options: sportOptions } = useSports();
  const categories = [...new Set([...SPORT_CATEGORIES, ...catalog.flatMap((entry) => entry.categories)])].sort((a, b) => a.localeCompare(b));
  const { t, m } = useTalentStrings();
  const active = [values.sport, values.category, values.state, values.level, values.age, values.availability, values.verified].filter(Boolean).length;
  const [open, setOpen] = useState(active > 0);
  const any = (label: string, options: { value: string; label: string }[]) => [{ value: "any", label }, ...options];
  const filter = (name: "sport" | "category" | "state" | "level" | "age" | "availability", options: { value: string; label: string }[]) => (
    <Select id={`search-${name}`} name={name} label={m(`search.${name}`)} defaultValue={values[name] || "any"} options={any(m("search.any"), options)} />
  );
  return (
    <form method="get" className="flex flex-col gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Select id="search-purpose" name="purpose" required defaultValue={values.purpose} label={m("search.purpose")} placeholder={m("search.choosePurpose")} helperText={m("search.purposeHint")}
          options={PURPOSES.map((value) => ({ value, label: m(`purposes.${value}`) }))} />
        {identities.length > 1 ? <Select id="search-as" name="as" defaultValue={values.as} label={m("search.as")} options={identities} /> : <input type="hidden" name="as" value={values.as} />}
      </div>
      <div>
        <button type="button" aria-expanded={open} aria-controls="search-filters" onClick={() => setOpen(!open)} className={buttonClass("quiet", "-ml-3 px-3")}>
          <SlidersHorizontal aria-hidden className="h-4 w-4" />{active ? m("search.filtersActive", { count: active }) : m("search.filters")}
        </button>
        <div id="search-filters" hidden={!open} className="mt-3">
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {filter("sport", sportOptions)}
            {filter("category", categories.map((name) => ({ value: name, label: name })))}
            {filter("state", INDIA_STATES_AND_UTS)}
            {filter("level", COMPETITION_LEVELS)}
            {filter("age", AGE_BANDS.filter((band) => showJuniorAges || !["under_14", "14_17"].includes(band)).map((value) => ({ value, label: m(`ageBands.${value}`) })))}
            {filter("availability", AVAILABILITY.map((value) => ({ value, label: m(`availability.${value}`) })))}
          </div>
          <div className="mt-5 max-w-md"><Choice name="verified" value="1" defaultChecked={values.verified === "1"} label={m("search.verified")} hint={m("search.verifiedHint")} /></div>
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <button type="submit" className={buttonClass()}>{t("workspace.search")}</button>
      </div>
    </form>
  );
}
