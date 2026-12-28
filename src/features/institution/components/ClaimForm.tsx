"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { claimRecordAction } from "../actions";
import { RELATIONSHIPS } from "../roster";

interface ClaimFormProps { code: string; isMinor: boolean; memberClaimed: boolean; guardianClaimed: boolean; today: string }

export function ClaimForm({ code, isMinor, memberClaimed, guardianClaimed, today }: ClaimFormProps) {
  const { t } = useTranslation();
  const [as, setAs] = useState(!isMinor ? "member" : memberClaimed ? "guardian" : guardianClaimed ? "member" : "");
  const options = [
    { value: "member", taken: memberClaimed ? t("institutionModule.claim.memberDone") : null },
    { value: "guardian", taken: guardianClaimed ? t("institutionModule.claim.guardianDone") : null },
  ];
  return (
    <ActionForm action={claimRecordAction} className="flex flex-col gap-6">
      {(errors) => (
        <>
          <input type="hidden" name="code" value={code} />
          {isMinor ? (
            <fieldset>
              <legend className="text-sm font-medium text-ink-800">{t("institutionModule.claim.who")}</legend>
              <div className="mt-2 divide-y divide-border-default rounded-xl border border-border-default">
                {options.map((option) => (
                  <label key={option.value} className="flex min-h-14 items-center gap-3 px-4 py-3 text-sm text-ink-900 has-disabled:text-ink-500">
                    <input type="radio" name="as" value={option.value} checked={as === option.value} disabled={option.taken !== null} onChange={() => setAs(option.value)} className="h-5 w-5 shrink-0 accent-brand-600" />
                    <span>{t(`institutionModule.claim.${option.value}`)}{option.taken && <span className="block text-ink-500">{option.taken}</span>}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : <input type="hidden" name="as" value="member" />}
          {as === "guardian" && (
            <Select id="claim-relationship" name="relationship" defaultValue="" label={t("institutionModule.claim.relationship")} error={errors.relationship}
              options={RELATIONSHIPS.map((value) => ({ value, label: t(`guardianModule.relationships.${value}`) }))} />
          )}
          <div>
            <Input id="claim-dob" name="dateOfBirth" type="date" max={today} label={t("institutionModule.claim.dateOfBirth")} error={errors.dateOfBirth} />
            <p className="mt-1.5 text-sm text-ink-500">{t("institutionModule.claim.dateHelp")}</p>
          </div>
          <SubmitButton>{t("institutionModule.claim.submit")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
