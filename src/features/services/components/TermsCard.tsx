import { getServerTranslations } from "@/i18n/server";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format-date";
import { formatInr } from "@/lib/format-inr";
import type { Tables } from "@/types/supabase";

type Terms = Tables<"service_terms">;

/** Every term on one screen, marking what differs from the version before. */
export async function TermsCard({ terms, previous }: { terms: Terms; previous?: Terms }) {
  const { t, locale } = await getServerTranslations();
  const rows: Array<[key: string, value: string, changed: boolean]> = (
    [
      ["when", (v) => formatDateTime(v.starts_at, locale)],
      ["duration", (v) => t("servicesModule.minutes", { count: v.duration_minutes })],
      ["fee", (v) => (v.fee_inr === 0 ? t("servicesModule.free") : formatInr(v.fee_inr))],
      ["mode", (v) => (v.mode === "online" ? t("servicesModule.modes.online") : [t("servicesModule.modes.in_person"), v.venue].filter(Boolean).join(", "))],
      ["scope", (v) => v.scope],
      ["cancellation", (v) => v.cancellation_terms],
      ["refund", (v) => v.refund_terms],
    ] satisfies Array<[string, (v: Terms) => string]>
  ).map(([key, read]) => [key, read(terms), previous !== undefined && read(previous) !== read(terms)]);
  return (
    <dl className="divide-y divide-border-default">
      {rows.map(([key, value, changed]) => (
        <div key={key} className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[9rem_1fr] sm:gap-4">
          <dt className="text-sm text-ink-500">{t(`servicesModule.terms.${key}`)}</dt>
          <dd className={cn("text-sm break-words whitespace-pre-line text-ink-900", key === "fee" && "font-semibold tabular-nums", key === "when" && "font-semibold")}>
            {value}
            {changed && <span className="ml-2 rounded-md bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-800">{t("servicesModule.terms.changed")}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
