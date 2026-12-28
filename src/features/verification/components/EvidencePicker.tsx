"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, FileText, RefreshCw } from "lucide-react";
import { useTranslation } from "@/i18n/LocaleProvider";
import { buttonClass } from "@/components/workspace/button-class";
import { cn } from "@/lib/cn";

export interface VaultDocument { path: string; title: string; detail: string }

/** Checkbox list of the member's own documents, submitted as repeated "evidence" values. */
export function EvidencePicker({ documents, label, optional, error }: { documents: VaultDocument[]; label: string; optional?: boolean; error?: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  return (
    <fieldset aria-describedby={error ? "evidence-error" : undefined}>
      <legend className="flex w-full items-baseline justify-between text-sm font-medium text-ink-800">
        {label}
        {optional && <span className="text-xs font-normal text-ink-500">{t("workspace.optional")}</span>}
      </legend>
      <p className="mt-1 text-sm text-ink-500">{t("verificationModule.evidence.hint")}</p>
      {documents.length > 0 ? (
        <ul className="mt-3 max-h-80 divide-y divide-border-default overflow-y-auto rounded-xl border border-border-default">
          {documents.map((document) => (
            <li key={document.path}>
              <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2.5 has-checked:bg-brand-50">
                <input type="checkbox" name="evidence" value={document.path} className="h-5 w-5 shrink-0 accent-brand-600" />
                <FileText aria-hidden className="h-4 w-4 shrink-0 text-ink-500" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink-900">{document.title}</span>
                  <span className="block text-xs text-ink-500">{document.detail}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-xl border border-dashed border-border-strong px-4 py-5 text-sm text-ink-600">{t("verificationModule.evidence.none")}</p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <a href="/workspace/vault" target="_blank" rel="noopener" className={buttonClass("secondary")}>
          {t("verificationModule.evidence.add")}<ExternalLink aria-hidden className="h-4 w-4" />
        </a>
        <button type="button" onClick={() => startRefresh(() => router.refresh())} disabled={isRefreshing} className={buttonClass("quiet")}>
          <RefreshCw aria-hidden className={cn("h-4 w-4", isRefreshing && "motion-safe:animate-spin")} />{t("verificationModule.evidence.refresh")}
        </button>
      </div>
      <p className="mt-2 text-xs text-ink-500">{t("verificationModule.evidence.addHint")}</p>
      {error && <p id="evidence-error" role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </fieldset>
  );
}
