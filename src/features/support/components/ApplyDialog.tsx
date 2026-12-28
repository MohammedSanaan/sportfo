"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import { toOptions } from "@/features/services/options";
import { useTranslation } from "@/i18n/LocaleProvider";
import { applyForSupportAction } from "../actions";

export interface SupportNeed { id: string; category: string; title: string; details: string | null; amount_inr: number | null }
interface ApplyDialogProps { programmeId: string; sponsor: string; categories: string[]; needs: SupportNeed[]; forId?: string; forName?: string }

export function ApplyDialog({ programmeId, sponsor, categories, needs, forId, forName }: ApplyDialogProps) {
  const { t } = useTranslation();
  const usable = needs.filter((need) => categories.includes(need.category));
  const [needId, setNeedId] = useState(usable[0]?.id ?? "new");
  const need = usable.find((item) => item.id === needId);
  const check = (name: string, label: string, error?: string) => (
    <div>
      <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-ink-800">
        <input type="checkbox" name={name} aria-invalid={error ? true : undefined} className="mt-1 h-4 w-4 shrink-0 accent-brand-600" />
        <span>{label}</span>
      </label>
      {error && <p role="alert" className="mt-1 ml-7 text-xs text-red-600">{error}</p>}
    </div>
  );
  return (
    <Dialog trigger={t("supportModule.apply.trigger")} triggerVariant="primary" triggerClassName="w-full"
      title={forName ? t("supportModule.apply.titleFor", { name: forName }) : t("supportModule.apply.title")}>
      {() => (
        <ActionForm action={applyForSupportAction} className="flex flex-col gap-4">
          {(errors) => (
            <>
              <input type="hidden" name="programmeId" value={programmeId} />
              {forId && <input type="hidden" name="for" value={forId} />}
              {need && <input type="hidden" name="needId" value={need.id} />}
              {usable.length > 0 && (
                <Select id="need" label={t("supportModule.apply.need")} value={needId} onChange={(event) => setNeedId(event.target.value)}
                  options={[...usable.map((item) => ({ value: item.id, label: item.title })), { value: "new", label: t("supportModule.apply.newNeed") }]} />
              )}
              <div key={needId} className="flex flex-col gap-4">
                <Select id="category" name="category" label={t("supportModule.apply.category")} placeholder={t("servicesModule.form.choose")} defaultValue={need?.category ?? (categories.length === 1 ? categories[0] : "")} options={toOptions(t, "supportModule.needs", categories)} error={errors.category} />
                <Input id="need-title" name="title" maxLength={160} label={t("supportModule.apply.needTitle")} defaultValue={need?.title} error={errors.title} />
                <Input id="amount" name="amount" inputMode="numeric" label={t("supportModule.apply.amount")} defaultValue={need?.amount_inr ?? ""} error={errors.amount} />
                <Textarea id="details" name="details" optional rows={3} maxLength={2000} label={t("supportModule.apply.details")} defaultValue={need?.details ?? ""} />
              </div>
              <div className="flex flex-col gap-3 rounded-xl bg-surface-muted p-4">
                {check("shareConsent", t("supportModule.apply.share", { sponsor }), errors.shareConsent)}
                {check("acceptTerms", t("supportModule.apply.terms"), errors.acceptTerms)}
              </div>
              <SubmitButton>{t("supportModule.apply.send")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}
