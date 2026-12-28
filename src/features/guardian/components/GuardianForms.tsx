"use client";

import type { ReactNode } from "react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import type { ButtonVariant } from "@/components/workspace/button-class";
import { Dialog } from "@/components/workspace/Dialog";
import { useTranslation } from "@/i18n/LocaleProvider";
import { formatDate } from "@/lib/format-date";
import { cancelInviteAction, endLinkAction, grantConsentAction, leaveInstitutionAction, redeemCodeAction, requestDobCorrectionAction, submitEvidenceAction, withdrawConsentAction } from "../actions";
import { RELATIONSHIPS } from "../purposes";
import { EvidenceField } from "./EvidenceField";

const ROW_ACTIONS = { cancelInvite: cancelInviteAction, endLink: endLinkAction, leave: leaveInstitutionAction, withdraw: withdrawConsentAction };

/** One-button form for an action on a row. */
export function RowAction({ action, fields, confirm, variant = "secondary", children }: {
  action: keyof typeof ROW_ACTIONS; fields: Record<string, string>; confirm?: string; variant?: ButtonVariant; children: ReactNode;
}) {
  return (
    <ActionForm action={ROW_ACTIONS[action]} confirm={confirm}>
      {Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <SubmitButton variant={variant}>{children}</SubmitButton>
    </ActionForm>
  );
}

export function RedeemForm({ isMinor, defaultCode }: { isMinor: boolean; defaultCode?: string }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={redeemCodeAction} resetOnSuccess>
      {(errors) => (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex-1">
            <Input id="guardian-code" name="code" label={t("guardianModule.redeem.code")} defaultValue={defaultCode} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20} error={errors.code} className="font-mono" />
          </div>
          {!isMinor && (
            <div className="flex-1">
              <Select id="guardian-relationship" name="relationship" defaultValue="" label={t("guardianModule.children.relationship")} error={errors.relationship}
                options={RELATIONSHIPS.map((value) => ({ value, label: t(`guardianModule.relationships.${value}`) }))} />
            </div>
          )}
          <SubmitButton variant="secondary" className="min-h-12 sm:mt-6.5">{t("guardianModule.redeem.submit")}</SubmitButton>
        </div>
      )}
    </ActionForm>
  );
}

export function EvidenceForm({ linkId }: { linkId: string }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={submitEvidenceAction} className="flex max-w-xl flex-col gap-5">
      <input type="hidden" name="linkId" value={linkId} />
      <EvidenceField id="guardian-evidence" label={t("guardianModule.child.evidence.file")} />
      <Textarea id="guardian-statement" name="statement" rows={3} maxLength={2000} optional label={t("guardianModule.child.evidence.statement")} />
      <SubmitButton className="self-start">{t("guardianModule.child.evidence.submit")}</SubmitButton>
    </ActionForm>
  );
}

export interface Notice { purpose: string; title: string; body: string }

export function GrantConsentForm({ linkId, noticeVersion, notices, needsParticipation }: { linkId: string; noticeVersion: string; notices: Notice[]; needsParticipation: boolean }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={grantConsentAction} resetOnSuccess>
      {(errors) => (
        <>
          <input type="hidden" name="linkId" value={linkId} />
          <input type="hidden" name="noticeVersion" value={noticeVersion} />
          <ul className="divide-y divide-border-default border-y border-border-default">
            {notices.map((notice) => (
              <li key={notice.purpose}>
                <label className="flex cursor-pointer gap-3.5 py-4">
                  <input type="checkbox" name="purpose" value={notice.purpose} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
                  <span>
                    <span className="block text-sm font-semibold text-ink-900">{notice.title}</span>
                    <span className="mt-1 block max-w-2xl text-sm leading-relaxed text-ink-600">{notice.body}</span>
                    {needsParticipation && notice.purpose === "platform_participation" && <span className="mt-1.5 block text-sm font-medium text-brand-700">{t("guardianModule.child.consent.first")}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <label className="mt-5 flex cursor-pointer gap-3.5 text-sm leading-relaxed text-ink-800">
            <input type="checkbox" name="confirm" value="yes" aria-invalid={errors.confirm ? true : undefined} aria-describedby={errors.confirm ? "consent-confirm-error" : undefined} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
            <span>
              {t("guardianModule.child.consent.confirm")}
              {errors.confirm && <span id="consent-confirm-error" role="alert" className="mt-1 block text-red-600">{errors.confirm}</span>}
            </span>
          </label>
          <SubmitButton className="mt-5">{t("guardianModule.child.consent.submit")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function DobCorrectionDialog({ userId, currentDob, today }: { userId: string; currentDob: string; today: string }) {
  const { t, locale } = useTranslation();
  return (
    <Dialog trigger={t("guardianModule.dob.trigger")} triggerVariant="quiet" title={t("guardianModule.dob.title")} description={t("guardianModule.dob.description")}>
      {(close) => (
        <ActionForm action={requestDobCorrectionAction} onSuccess={close} className="flex flex-col gap-5">
          {(errors) => (
            <>
              <input type="hidden" name="userId" value={userId} />
              <p className="text-sm text-ink-600">{t("guardianModule.dob.current", { date: formatDate(currentDob, locale) })}</p>
              <Input id="dob-requested" name="dateOfBirth" type="date" max={today} label={t("guardianModule.dob.requested")} error={errors.dateOfBirth} />
              <Textarea id="dob-reason" name="reason" rows={3} maxLength={2000} label={t("guardianModule.dob.reason")} error={errors.reason} />
              <EvidenceField id="dob-evidence" label={t("guardianModule.child.evidence.file")} />
              <SubmitButton>{t("guardianModule.dob.submit")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}
