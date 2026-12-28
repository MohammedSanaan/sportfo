import { StatusPill } from "@/components/workspace/StatusPill";
import { registrationLabel } from "@/features/admin-console/registration-label";
import { translate } from "@/i18n/dictionary";
import type { Locale } from "@/i18n/config";
import { formatDate } from "@/lib/format-date";

export interface AdminRegistrationRow {
  id: string;
  sportfo_id: string | null;
  display_name: string | null;
  registration_type: string;
  status: string;
  registered_at: string | null;
}

// Deliberately narrow: SportFo ID, display name, category, date, status.
// Never phone, private email, or document paths -- those live only on the
// role-specific profile tables, which this list's data source
// (admin_list_registrations) never selects from.
export function RegistrationsTable({ rows, locale }: { rows: AdminRegistrationRow[]; locale: Locale }) {
  const t = (key: string) => translate(locale, key);
  return (
    <section className="rounded-2xl border border-border-default bg-surface">
      <h3 className="border-b border-border-default px-5 py-4 text-[15px] font-semibold text-ink-900">{t("adminDashboard.table.title")}</h3>
      {rows.length === 0 ? <p className="px-5 py-8 text-sm text-ink-500">{t("adminDashboard.table.empty")}</p> : (
        <ul className="divide-y divide-border-default">
          {rows.map((row) => (
            <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 px-5 py-3 text-sm md:grid-cols-[7rem_minmax(0,1fr)_minmax(0,1fr)_7rem_6rem]">
              <span className="text-ink-500 tabular-nums max-md:col-start-1 max-md:row-start-2">{row.sportfo_id}</span>
              <span className="truncate font-medium text-ink-900 max-md:row-start-1">{row.display_name || "-"}</span>
              <span className="truncate text-ink-700 max-md:col-start-1 max-md:row-start-3">{registrationLabel(row.registration_type, t)}</span>
              <span className="text-ink-500 max-md:col-start-2 max-md:row-start-2 max-md:text-right">{formatDate(row.registered_at, locale)}</span>
              <span className="justify-self-end max-md:col-start-2 max-md:row-start-1"><StatusPill status={row.status} label={t(`adminDashboard.status.${row.status}`)} /></span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
