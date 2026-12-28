import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { getServerTranslations } from "@/i18n/server";
import { formatDate } from "@/lib/format-date";
import type { Database } from "@/types/supabase";

type ResultRow = Database["public"]["Functions"]["get_event_results"]["Returns"][number];
type Sheet = Database["public"]["Tables"]["event_result_sheets"]["Row"];

interface EventResultsProps {
  categories: Array<{ id: string; name: string }>;
  sheets: Sheet[];
  results: ResultRow[];
}

export async function EventResults({ categories, sheets, results }: EventResultsProps) {
  const { t, locale } = await getServerTranslations();
  const published = categories.flatMap((category) => {
    const sheet = sheets.find((item) => item.category_id === category.id && item.status === "published");
    return sheet ? [{ category, sheet, rows: results.filter((row) => row.category_id === category.id) }] : [];
  });
  if (published.length === 0) return null;
  const hasJuniors = results.some((row) => row.display_name === "Junior participant");
  return (
    <section className="flex flex-col gap-6" id="results">
      <h2 className="text-lg font-semibold tracking-tight">{t("eventsModule.detail.results")}</h2>
      {published.map(({ category, sheet, rows }) => (
        <div key={category.id}>
          <h3 className="font-semibold text-ink-900">{category.name}</h3>
          <p className="mt-1 text-sm text-ink-500">
            {[
              t("eventsModule.detail.resultsSource", { source: [t(`eventsModule.source.${sheet.source}`), sheet.source_detail].filter(Boolean).join(", ") }),
              t("eventsModule.detail.resultsPublished", { date: formatDate(sheet.published_at, locale) }),
              sheet.corrected_at && t("eventsModule.detail.resultsCorrected", { date: formatDate(sheet.corrected_at, locale) }),
            ].filter(Boolean).join(" · ")}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-ink-500">
            {sheet.verification_status === "verified" ? (
              <>
                <span className="inline-flex items-center gap-1 font-medium text-emerald-800"><BadgeCheck aria-hidden className="h-4 w-4" />{t("eventsModule.detail.resultsVerified")}.</span>
                {t("eventsModule.detail.resultsVerifiedHelp")}
              </>
            ) : t("eventsModule.detail.resultsNotVerified")}
          </p>
          <table className="mt-3 w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border-default text-ink-500">
                <th scope="col" className="w-14 py-2 font-medium">{t("eventsModule.detail.placement")}</th>
                <th scope="col" className="py-2 font-medium">{t("eventsModule.detail.participant")}</th>
                <th scope="col" className="py-2 text-right font-medium">{t("eventsModule.detail.mark")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-default">
              {rows.map((row, index) => (
                <tr key={row.registration_id ?? `${category.id}-${index}`} className="align-top">
                  <td className="py-3 font-semibold tabular-nums">{row.placement ?? "–"}</td>
                  <td className="py-3 pr-3">
                    {row.public_slug ? <Link href={`/a/${row.public_slug}`} className="font-medium text-brand-700 hover:underline">{row.display_name}</Link> : row.display_name}
                    {row.is_mine && <span className="ml-2 text-xs font-semibold text-brand-700">{t("eventsModule.detail.you")}</span>}
                    {row.note && <span className="mt-0.5 block text-ink-500">{row.note}</span>}
                    {row.corrected_at && (
                      <span className="mt-0.5 block text-ink-500">{t("eventsModule.detail.correction", { date: formatDate(row.corrected_at, locale), reason: row.correction_reason })}</span>
                    )}
                  </td>
                  <td className="py-3 text-right tabular-nums">{row.outcome === "finished" ? (row.mark ?? "–") : t(`eventsModule.common.outcome.${row.outcome}`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      {hasJuniors && <p className="text-sm text-ink-500">{t("eventsModule.detail.juniorsMasked")}</p>}
    </section>
  );
}
