"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { submitClaimAction } from "../actions";
import { CLAIM_TYPES, type ClaimType } from "../claims";
import { EvidencePicker, type VaultDocument } from "./EvidencePicker";

export function ClaimForm({ documents, initialType }: { documents: VaultDocument[]; initialType: ClaimType }) {
  const { t } = useTranslation();
  const [type, setType] = useState<ClaimType>(initialType);
  const suffix = type === "identity" ? "Identity" : "Qualification";
  return (
    <ActionForm action={submitClaimAction} className="flex flex-col gap-7">
      {(errors) => (
        <>
          <fieldset>
            <legend className="text-sm font-medium text-ink-800">{t("verificationModule.form.type")}</legend>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {CLAIM_TYPES.map((option) => (
                <label key={option} className="flex cursor-pointer gap-3 rounded-xl border border-border-default p-4 has-checked:border-brand-600 has-checked:bg-brand-50">
                  <input type="radio" name="type" value={option} checked={type === option} onChange={() => setType(option)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
                  <span>
                    <span className="block text-sm font-semibold text-ink-900">{t(`verificationModule.form.${option}`)}</span>
                    <span className="mt-1 block text-sm leading-relaxed text-ink-500">{t(`verificationModule.form.${option}Hint`)}</span>
                  </span>
                </label>
              ))}
            </div>
            {errors.type && <p role="alert" className="mt-2 text-sm text-red-700">{errors.type}</p>}
          </fieldset>
          <Input id="claim-title" name="title" maxLength={200} label={t(`verificationModule.form.claim${suffix}`)} helperText={t(`verificationModule.form.claim${suffix}Hint`)} error={errors.title} />
          <EvidencePicker documents={documents} label={t("verificationModule.evidence.label")} error={errors.evidence} />
          <Textarea id="claim-statement" name="statement" maxLength={4000} optional label={t("verificationModule.form.details")} helperText={t("verificationModule.form.detailsHint")} />
          <SubmitButton className="self-start">{t("verificationModule.form.submit")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
