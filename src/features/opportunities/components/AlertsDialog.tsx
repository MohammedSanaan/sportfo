"use client";

import { Bell } from "lucide-react";
import { Select } from "@/components/ui/Select";
import { FieldShell } from "@/components/ui/FieldShell";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import { useTranslation } from "@/i18n/LocaleProvider";
import { INDIA_STATES_AND_UTS } from "@/lib/locations/india-states";
import { useSports } from "@/lib/sports/SportsProvider";
import { saveAlertsAction } from "../actions";
import { CheckboxField } from "./CheckboxField";

export interface AlertSettings { opportunities: boolean; jobs: boolean; sports: string[]; state: string | null }

export function AlertsDialog({ settings, suggested, isMinor }: { settings: AlertSettings | null; suggested: AlertSettings; isMinor: boolean }) {
  const { options: sportOptions } = useSports();
  const { t } = useTranslation();
  const values = settings ?? suggested;
  const isOn = Boolean(settings && (settings.opportunities || settings.jobs));
  return (
    <Dialog
      trigger={<><Bell aria-hidden className="h-4 w-4" />{t(isOn ? "opportunitiesModule.alerts.triggerOn" : "opportunitiesModule.alerts.trigger")}</>}
      title={t("opportunitiesModule.alerts.title")}
      description={t("opportunitiesModule.alerts.description")}
    >
      {(close) => (
        <ActionForm action={saveAlertsAction} onSuccess={close} className="flex flex-col gap-5">
          {(errors) => (
            <>
              {isMinor && <p className="rounded-xl bg-surface-muted px-4 py-3 text-sm text-ink-600">{t("opportunitiesModule.alerts.minor")}</p>}
              <div>
                <CheckboxField name="opportunities" label={t("opportunitiesModule.alerts.opportunities")} defaultChecked={values.opportunities} />
                <CheckboxField name="jobs" label={t("opportunitiesModule.alerts.jobs")} defaultChecked={values.jobs} />
              </div>
              <FieldShell label={t("opportunitiesModule.alerts.sports")} htmlFor="alert-sports" error={errors.sports} helperText={t("opportunitiesModule.alerts.sportsHint")}>
                <select id="alert-sports" name="sports" multiple size={6} defaultValue={values.sports} className="w-full rounded-xl border border-border-default bg-surface p-2 text-sm text-ink-900 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none">
                  {sportOptions.map((option) => <option key={option.value} value={option.value} className="rounded px-2 py-1.5">{option.label}</option>)}
                </select>
              </FieldShell>
              <Select
                id="alert-state" name="state" label={t("opportunitiesModule.alerts.state")} helperText={t("opportunitiesModule.alerts.stateHint")} defaultValue={values.state ?? "any"}
                options={[{ value: "any", label: t("opportunitiesModule.filters.anyState") }, ...INDIA_STATES_AND_UTS]}
              />
              <SubmitButton>{t("opportunitiesModule.alerts.save")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}
