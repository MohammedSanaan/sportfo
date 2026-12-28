"use client";

import { Fragment } from "react";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { saveSettingAction } from "../actions";
import { ReasonDialog } from "./ReasonDialog";

export function FeatureFlagsForm({ flags, others }: { flags: Array<{ key: string; label: string; on: boolean }>; others: Array<{ key: string; on: boolean }> }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={saveSettingAction} className="flex flex-col gap-5">
      {(errors) => (
        <>
          <input type="hidden" name="key" value="features" />
          <input type="hidden" name="kind" value="flags" />
          {/* Saved as one value, so the switches that aren't shown go along unchanged. */}
          {others.map((flag) => <Fragment key={flag.key}><input type="hidden" name="flag" value={flag.key} />{flag.on && <input type="hidden" name="on" value={flag.key} />}</Fragment>)}
          <ul className="divide-y divide-border-default">
            {flags.map((flag) => (
              <li key={flag.key}>
                <input type="hidden" name="flag" value={flag.key} />
                <label className="flex min-h-13 cursor-pointer items-center justify-between gap-4 text-sm font-medium text-ink-900">
                  {flag.label}
                  <input type="checkbox" role="switch" name="on" value={flag.key} defaultChecked={flag.on} className="peer sr-only" />
                  <span aria-hidden className="relative h-7 w-12 shrink-0 rounded-full bg-slate-400 transition-colors duration-150 peer-checked:bg-brand-600 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 peer-focus-visible:ring-offset-2 after:absolute after:top-1 after:left-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform after:duration-150 peer-checked:after:translate-x-5" />
                </label>
              </li>
            ))}
          </ul>
          <Textarea id="features-reason" name="reason" rows={2} maxLength={2000} label={t("adminModule.reason")} helperText={t("adminModule.reasonAudit")} error={errors.reason} />
          <SubmitButton className="self-start">{t("adminModule.settings.saveFeatures")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function SettingDialog({ settingKey, name, hint, value }: { settingKey: string; name: string; hint: string; value: string | number }) {
  const { t } = useTranslation();
  const isNumber = typeof value === "number";
  return (
    <ReasonDialog
      id={settingKey} action={saveSettingAction} hidden={{ key: settingKey, kind: isNumber ? "number" : "text" }} trigger={t("adminModule.settings.change")}
      title={t("adminModule.settings.changeTitle", { name })} submit={t("workspace.save")}
    >
      {(errors) => (
        <Input
          id={`setting-${settingKey}`} name="value" type={isNumber ? "number" : "text"} inputMode={isNumber ? "numeric" : undefined} min={isNumber ? 1 : undefined} max={isNumber ? 1000 : undefined}
          defaultValue={value} label={t("adminModule.settings.value")} helperText={hint} error={errors.value}
        />
      )}
    </ReasonDialog>
  );
}
