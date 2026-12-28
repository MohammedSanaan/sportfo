import { SectionCard } from "@/components/ui/SectionCard";
import { translate } from "@/i18n/dictionary";
import type { Locale } from "@/i18n/config";
import { formatDate } from "@/lib/format-date";
import type { Database } from "@/types/supabase";

type PublicRecord = Database["public"]["Functions"]["get_public_sporting_records"]["Returns"][number];

/** Journey entries the athlete chose to show. The database already leaves out private entries and injuries. */
export function PublicJourneySection({ records, locale }: { records: PublicRecord[]; locale: Locale }) {
  if (records.length === 0) return null;
  const t = (key: string) => translate(locale, key);
  return (
    <SectionCard title={t("profileModule.publicJourney.title")} description={t("profileModule.publicJourney.description")}>
      <ul className="-my-4 divide-y divide-border-default">
        {records.map((record) => {
          const dates = [record.started_on, record.ended_on].filter(Boolean).map((date) => formatDate(date, locale)).join(" – ");
          const facts = [
            t(`profileModule.journey.kinds.${record.kind}`),
            record.organisation,
            record.sport,
            record.level && t(`profileModule.levels.${record.level}`),
            record.location,
          ];
          return (
            <li key={record.id} className="py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="min-w-0 font-semibold break-words text-ink-900">{record.title}</h3>
                <p className="text-sm text-ink-500">{dates}</p>
              </div>
              <p className="mt-1 text-sm text-ink-600">{facts.filter(Boolean).join(", ")}</p>
              {record.result && <p className="mt-1 text-sm font-medium text-ink-800">{record.result}</p>}
              {record.details && <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-ink-600">{record.details}</p>}
              <p className="mt-2 text-xs font-medium text-ink-500">
                {t(record.is_verified ? "profileModule.publicJourney.verified" : "profileModule.publicJourney.selfReported")}
              </p>
            </li>
          );
        })}
      </ul>
    </SectionCard>
  );
}
