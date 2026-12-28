"use client";

import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import type { ButtonVariant } from "@/components/workspace/button-class";
import { EvidencePicker, type EvidenceDocument } from "@/features/services/components/EvidencePicker";
import { NoteDialog } from "@/features/services/components/RequestActions";
import { useTranslation } from "@/i18n/LocaleProvider";
import { formatInr } from "@/lib/format-inr";
import { commitSupportAction, recordSupportAction, releaseSupportAction, updateApplicationAction } from "../actions";

export function StartReview({ id }: { id: string }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={updateApplicationAction}>
      <input type="hidden" name="id" value={id} />
      <SubmitButton name="step" value="under_review" variant="secondary">{t("supportModule.application.review")}</SubmitButton>
    </ActionForm>
  );
}

/** Ask, decline, withdraw or release: a decision with a written note. */
export function Decision({ id, step }: { id: string; step: "clarification" | "declined" | "withdrawn" | "release" }) {
  const { t } = useTranslation();
  const key = `supportModule.application.${step}`;
  const isDestructive = step !== "clarification";
  return (
    <NoteDialog id={id} trigger={t(`${key}.trigger`)} variant={isDestructive ? "danger" : "secondary"} title={t(`${key}.title`)} description={t(`${key}.help`)}
      label={t(`${key}.note`)} submit={t(`${key}.submit`)} submitVariant={isDestructive ? "danger" : "primary"} optional={step === "withdrawn"}
      action={step === "release" ? releaseSupportAction : updateApplicationAction}>
      <input type="hidden" name="step" value={step} />
    </NoteDialog>
  );
}

export function CommitDialog({ id, suggested, available }: { id: string; suggested: number; available: number }) {
  const { t } = useTranslation();
  return (
    <Dialog trigger={t("supportModule.commit.trigger")} triggerVariant="primary" title={t("supportModule.commit.title")} description={t("supportModule.commit.help", { amount: formatInr(available) })}>
      {(close) => (
        <ActionForm action={commitSupportAction} onSuccess={close} className="flex flex-col gap-4">
          {(errors) => (
            <>
              <input type="hidden" name="id" value={id} />
              <Input id="commit-amount" name="amount" inputMode="numeric" label={t("supportModule.commit.amount")} defaultValue={suggested} error={errors.amount} />
              <Textarea id="commit-note" name="note" optional rows={3} maxLength={2000} label={t("supportModule.commit.note")} />
              <SubmitButton>{t("supportModule.commit.submit")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}

interface RecordDialogProps { id: string; stage: "received" | "allocated" | "utilised" | "note"; left?: number; today: string; documents: EvidenceDocument[]; variant?: ButtonVariant }

export function RecordDialog({ id, stage, left, today, documents, variant = "secondary" }: RecordDialogProps) {
  const { t } = useTranslation();
  const key = `supportModule.record.${stage}`;
  return (
    <Dialog trigger={t(`${key}.trigger`)} triggerVariant={variant} title={t(`${key}.title`)} description={t(`${key}.help`)}>
      {(close) => (
        <ActionForm action={recordSupportAction} onSuccess={close} resetOnSuccess className="flex flex-col gap-4">
          {(errors) => (
            <>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="stage" value={stage} />
              <div className="grid gap-4 sm:grid-cols-2">
                {stage !== "note" && <Input id={`${stage}-amount`} name="amount" inputMode="numeric" label={t("supportModule.record.amount")} helperText={t("supportModule.record.left", { amount: formatInr(left ?? 0) })} defaultValue={left} key={left} error={errors.amount} />}
                <Input id={`${stage}-date`} name="date" type="date" max={today} defaultValue={today} label={t("supportModule.record.date")} error={errors.date} />
              </div>
              <Textarea id={`${stage}-note`} name="note" rows={3} maxLength={2000} optional={stage === "received"} label={t(`${key}.note`)} error={errors.note} />
              <EvidencePicker legend={t(stage === "utilised" ? "supportModule.record.evidence" : "supportModule.record.evidenceOptional")} helperText={t("supportModule.record.evidenceHelp")} documents={documents} category="other" error={errors.documents} />
              <SubmitButton>{t("supportModule.record.save")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}

export function SupportMessageForm({ id }: { id: string }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={updateApplicationAction} resetOnSuccess className="flex flex-col gap-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="step" value="note" />
      <Textarea id="support-message" name="note" required rows={3} maxLength={2000} label={t("servicesModule.request.reply")} />
      <SubmitButton variant="secondary" className="self-start">{t("servicesModule.request.replySend")}</SubmitButton>
    </ActionForm>
  );
}
