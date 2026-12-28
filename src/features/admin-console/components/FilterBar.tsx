import type { ReactNode } from "react";
import Link from "next/link";
import { buttonClass } from "@/components/workspace/button-class";
import { getServerTranslations } from "@/i18n/server";

export interface FilterSelect { name: string; label: string; value: string; options: Array<{ value: string; label: string }> }

// A plain GET form, so every filter lives in the URL and survives refresh,
// back and sharing.
export async function FilterBar({ path, selects = [], hidden = {}, filtered, submitLabel, children }: {
  path: string; selects?: FilterSelect[]; hidden?: Record<string, string>; filtered: boolean; submitLabel?: string; children?: ReactNode;
}) {
  const { t } = await getServerTranslations();
  return (
    <form action={path} className="grid items-end gap-3 sm:flex sm:flex-wrap">
      {Object.entries(hidden).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />)}
      {children}
      {selects.map((select) => (
        <label key={select.name} className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-ink-800">
          {select.label}
          <select key={select.value} name={select.name} defaultValue={select.value} className="h-11 rounded-xl border border-border-default bg-surface px-3 text-sm font-normal text-ink-900 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none sm:min-w-44">
            {select.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
      ))}
      <div className="flex gap-2">
        <button className={buttonClass("secondary")}>{submitLabel ?? t("workspace.filter")}</button>
        {filtered && <Link href={path} className={buttonClass("quiet")}>{t(submitLabel ? "adminModule.clear" : "workspace.clearFilters")}</Link>}
      </div>
    </form>
  );
}

export function FilterInput({ name, label, value, type = "text", placeholder, className = "" }: { name: string; label: string; value: string; type?: string; placeholder?: string; className?: string }) {
  return (
    <label className={`flex min-w-0 flex-col gap-1.5 text-sm font-medium text-ink-800 ${className}`}>
      {label}
      <input key={value} type={type} name={name} defaultValue={value} placeholder={placeholder} className="h-11 w-full rounded-xl border border-border-default bg-surface px-3 text-sm font-normal text-ink-900 placeholder:text-ink-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none" />
    </label>
  );
}
