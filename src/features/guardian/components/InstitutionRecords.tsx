import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { getServerTranslations } from "@/i18n/server";
import type { InstitutionRecord } from "../queries";
import { RowAction } from "./GuardianForms";

const TONES = { provisional: "neutral", consent_pending: "warning", active: "success" } as const;

export async function InstitutionRecords({ records }: { records: InstitutionRecord[] }) {
  if (records.length === 0) return null;
  const { t } = await getServerTranslations();
  return (
    <Panel title={t("guardianModule.institutions.title")} description={t("guardianModule.institutions.description")}>
      <ul className="divide-y divide-border-default">
        {records.map((record) => (
          <li key={record.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink-900">{record.organisation}</p>
              <p className="mt-0.5 text-sm text-ink-500">
                {record.is_mine ? t("guardianModule.institutions.you") : record.name}, {record.cohort}
                {record.waiting_for_child && `. ${t("guardianModule.institutions.waitingChild")}`}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <StatusPill status={record.status} tone={TONES[record.status as keyof typeof TONES]} label={t(`guardianModule.institutions.status.${record.status}`)} />
              <RowAction action="leave" fields={{ id: record.id }} confirm={t("guardianModule.institutions.leaveConfirm")}>{t("guardianModule.institutions.leave")}</RowAction>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
