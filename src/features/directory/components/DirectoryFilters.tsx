import Link from "next/link";
import { Search } from "lucide-react";
import { buttonClass } from "@/components/workspace/button-class";
import { getServerTranslations } from "@/i18n/server";

interface FilterSelect { name: string; label: string; any: string; value: string; options: Array<{ value: string; label: string }> }
interface DirectoryFiltersProps {
  path: string;
  searchLabel: string;
  query: string;
  selects: FilterSelect[];
  checkbox?: { name: string; label: string; checked: boolean };
}

const CONTROL = "h-12 w-full min-w-0 rounded-xl border border-border-strong bg-surface text-sm text-ink-900 transition-colors focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

// A plain GET form: filters land in the URL, so they survive back, refresh
// and sharing, and work before any script loads.
export async function DirectoryFilters({ path, searchLabel, query, selects, checkbox }: DirectoryFiltersProps) {
  const { t } = await getServerTranslations();
  const active = Boolean(query || checkbox?.checked || selects.some((select) => select.value));
  return (
    <form method="get" action={path} role="search" className="flex flex-col gap-4 border-b border-border-default pb-6">
      <div className="flex gap-2.5">
        <div className="relative min-w-0 flex-1">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-500" />
          <input type="search" name="q" defaultValue={query} aria-label={searchLabel} placeholder={searchLabel} maxLength={100} className={`${CONTROL} pr-3 pl-10`} />
        </div>
        <button type="submit" className={buttonClass("primary", "h-12")}>{t("workspace.search")}</button>
      </div>
      <div className="grid gap-3 sm:flex sm:flex-wrap sm:items-end">
        {selects.map((select) => (
          <label key={select.name} className="flex flex-col gap-1.5 text-sm font-medium text-ink-800 sm:w-52">
            {select.label}
            <select name={select.name} defaultValue={select.value} className={`${CONTROL} px-3.5 font-normal`}>
              <option value="">{select.any}</option>
              {select.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
        ))}
        {checkbox && (
          <label className="flex min-h-12 cursor-pointer items-center gap-2.5 text-sm font-medium text-ink-800">
            <input type="checkbox" name={checkbox.name} value="1" defaultChecked={checkbox.checked} className="h-5 w-5 accent-brand-600" />
            {checkbox.label}
          </label>
        )}
        {active && <Link href={path} className={buttonClass("quiet", "h-12 px-3")}>{t("workspace.clearFilters")}</Link>}
      </div>
    </form>
  );
}
