"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { savePreferencesAction } from "./actions";
import { ALWAYS_ON, NOTIFICATION_CATEGORIES } from "./categories";

export type Preferences = Record<string, { inApp: boolean; push: boolean }>;

const BOX = "h-5 w-5 accent-brand-600 disabled:opacity-50";
const CELL = "flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-ink-700 has-disabled:cursor-default sm:w-32 sm:justify-center";

export function PreferencesForm({ initial }: { initial: Preferences }) {
  const { t } = useTranslation();
  const [values, setValues] = useState(initial);
  const change = (category: string, patch: Partial<{ inApp: boolean; push: boolean }>) =>
    setValues((current) => ({ ...current, [category]: { ...current[category], ...patch } }));

  return (
    <ActionForm action={savePreferencesAction} className="flex flex-col gap-5">
      <div aria-hidden className="hidden text-sm font-medium text-ink-500 sm:flex">
        <span className="flex-1" />
        <span className="w-32 text-center">{t("messagesModule.preferences.inApp")}</span>
        <span className="w-32 text-center">{t("messagesModule.preferences.push")}</span>
      </div>
      <div className="-mt-3 divide-y divide-border-default border-y border-border-default">
        {NOTIFICATION_CATEGORIES.map((category) => {
          const always = ALWAYS_ON.includes(category);
          const { inApp, push } = values[category];
          return (
            <fieldset key={category} className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-center">
              <legend className="sr-only">{t(`messagesModule.notifications.categories.${category}`)}</legend>
              <div className="min-w-0 flex-1">
                <p aria-hidden className="text-sm font-semibold text-ink-900">{t(`messagesModule.notifications.categories.${category}`)}</p>
                <p className="text-sm text-ink-500">{t(`messagesModule.preferences.hints.${category}`)}</p>
              </div>
              <div className="flex gap-6 sm:gap-0">
                <label className={CELL}>
                  <input type="checkbox" name={`in_app.${category}`} checked={inApp} disabled={always} onChange={(event) => change(category, { inApp: event.target.checked })} className={BOX} />
                  <span className="sm:sr-only">{t("messagesModule.preferences.inApp")}{always && ` (${t("messagesModule.preferences.alwaysOn").toLowerCase()})`}</span>
                </label>
                <label className={CELL}>
                  {/* Nothing is sent to the phone for a topic that is off in SportFo. */}
                  <input type="checkbox" name={`push.${category}`} checked={inApp && push} disabled={!inApp} onChange={(event) => change(category, { push: event.target.checked })} className={BOX} />
                  <span className="sm:sr-only">{t("messagesModule.preferences.push")}</span>
                </label>
              </div>
            </fieldset>
          );
        })}
      </div>
      <p className="text-sm leading-relaxed text-ink-500">{t("messagesModule.preferences.safety")}</p>
      <SubmitButton className="self-start">{t("workspace.save")}</SubmitButton>
    </ActionForm>
  );
}
