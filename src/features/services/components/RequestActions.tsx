"use client";

import { useState, type ReactNode } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/cn";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import type { ButtonVariant } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";
import { isoToIndiaInput } from "@/lib/format-date";
import { advanceRequestAction, messageRequestAction, proposeTermsAction, resolveDisputeAction, respondTermsAction, submitFeedbackAction } from "../actions";
import { DURATIONS } from "../options";

export function MessageForm({ id }: { id: string }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={messageRequestAction} resetOnSuccess className="flex flex-col gap-3">
      {(errors) => (
        <>
          <input type="hidden" name="id" value={id} />
          <Textarea id="note" name="note" rows={3} maxLength={2000} label={t("servicesModule.request.reply")} error={errors.note} />
          <SubmitButton variant="secondary" className="self-start">{t("servicesModule.request.replySend")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export interface TermsDraft {
  startsAt: string | null; duration: number; fee: number; mode: string; venue: string; scope: string; cancellation: string; refund: string;
}

export function TermsForm({ id, draft, trigger, variant }: { id: string; draft: TermsDraft; trigger: string; variant?: ButtonVariant }) {
  const { t } = useTranslation();
  const durations = [...new Set([...DURATIONS, draft.duration])].sort((a, b) => a - b);
  return (
    <Dialog trigger={trigger} triggerVariant={variant ?? "primary"} title={t("servicesModule.terms.formTitle")} description={t("servicesModule.terms.formHelp")}>
      {(close) => (
        <ActionForm action={proposeTermsAction} onSuccess={close} className="flex flex-col gap-4">
          {(errors) => (
            <>
              <input type="hidden" name="id" value={id} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input id="terms-startsAt" name="startsAt" type="datetime-local" label={t("servicesModule.terms.when")} helperText={t("servicesModule.request.zone")} defaultValue={isoToIndiaInput(draft.startsAt)} error={errors.startsAt} />
                <Select id="terms-duration" name="duration" label={t("servicesModule.terms.duration")} defaultValue={String(draft.duration)} options={durations.map((value) => ({ value: String(value), label: t("servicesModule.minutes", { count: value }) }))} error={errors.duration} />
                <Input id="terms-fee" name="fee" inputMode="numeric" label={t("servicesModule.terms.feeInput")} defaultValue={draft.fee} error={errors.fee} />
                <Select id="terms-mode" name="mode" label={t("servicesModule.terms.mode")} defaultValue={draft.mode} options={["in_person", "online"].map((value) => ({ value, label: t(`servicesModule.modes.${value}`) }))} error={errors.mode} />
              </div>
              <Input id="terms-venue" name="venue" maxLength={300} label={t("servicesModule.terms.venue")} helperText={t("servicesModule.terms.venueHelp")} defaultValue={draft.venue} error={errors.venue} />
              <Textarea id="terms-scope" name="scope" rows={3} maxLength={2000} label={t("servicesModule.terms.scope")} defaultValue={draft.scope} error={errors.scope} />
              <Textarea id="terms-cancellation" name="cancellationTerms" rows={2} maxLength={2000} label={t("servicesModule.terms.cancellation")} defaultValue={draft.cancellation} error={errors.cancellationTerms} />
              <Textarea id="terms-refund" name="refundTerms" rows={2} maxLength={2000} label={t("servicesModule.terms.refund")} defaultValue={draft.refund} error={errors.refundTerms} />
              <SubmitButton>{t("servicesModule.terms.send")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}

export function TermsDecision({ id, version, isReschedule }: { id: string; version: number; isReschedule: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap gap-2.5">
      <ActionForm action={respondTermsAction}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="version" value={version} />
        <SubmitButton name="decision" value="accept">{t(isReschedule ? "servicesModule.terms.acceptNew" : "servicesModule.terms.accept")}</SubmitButton>
      </ActionForm>
      <NoteDialog id={id} trigger={t("servicesModule.terms.decline")} variant="secondary" title={t("servicesModule.terms.declineTitle")}
        description={t(isReschedule ? "servicesModule.terms.declineRescheduleHelp" : "servicesModule.terms.declineHelp")}
        label={t("servicesModule.terms.declineNote")} submit={t("servicesModule.terms.declineSend")} action={respondTermsAction} optional>
        <input type="hidden" name="version" value={version} />
        <input type="hidden" name="decision" value="decline" />
      </NoteDialog>
    </div>
  );
}

interface NoteDialogProps {
  id: string;
  trigger: ReactNode;
  variant: ButtonVariant;
  title: string;
  description?: string;
  label: string;
  submit: string;
  submitVariant?: ButtonVariant;
  optional?: boolean;
  action: Parameters<typeof ActionForm>[0]["action"];
  children: ReactNode;
}

/** A decision that comes with a written reason. */
export function NoteDialog({ id, trigger, variant, title, description, label, submit, submitVariant, optional, action, children }: NoteDialogProps) {
  return (
    <Dialog trigger={trigger} triggerVariant={variant} title={title} description={description}>
      {(close) => (
        <ActionForm action={action} onSuccess={close} className="flex flex-col gap-4">
          <input type="hidden" name="id" value={id} />
          {children}
          <Textarea id={`note-${title.replace(/\W+/g, "-")}`} name="note" rows={4} maxLength={2000} label={label} optional={optional} required={!optional} />
          <SubmitButton variant={submitVariant}>{submit}</SubmitButton>
        </ActionForm>
      )}
    </Dialog>
  );
}

export function StepButton({ id, step }: { id: string; step: "start" | "complete" }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={advanceRequestAction} confirm={step === "complete" ? t("servicesModule.request.completeConfirm") : undefined}>
      <input type="hidden" name="id" value={id} />
      <SubmitButton name="step" value={step}>{t(`servicesModule.request.${step}`)}</SubmitButton>
    </ActionForm>
  );
}

export function ReasonStep({ id, step, wording }: { id: string; step: "close" | "dispute"; wording: "withdraw" | "decline" | "cancel" | "dispute" }) {
  const { t } = useTranslation();
  const key = `servicesModule.request.${wording}`;
  return (
    <NoteDialog id={id} trigger={t(`${key}.trigger`)} variant={wording === "dispute" ? "quiet" : "danger"} title={t(`${key}.title`)} description={t(`${key}.help`)}
      label={t(`${key}.note`)} submit={t(`${key}.submit`)} submitVariant={wording === "dispute" ? "primary" : "danger"} optional={wording === "withdraw"} action={advanceRequestAction}>
      <input type="hidden" name="step" value={step} />
    </NoteDialog>
  );
}

export function ResolveForm({ id }: { id: string }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={resolveDisputeAction} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={id} />
      <Textarea id="resolve-note" name="note" required maxLength={2000} label={t("servicesModule.dispute.note")} helperText={t("servicesModule.dispute.noteHelp")} />
      <div className="flex flex-wrap gap-2.5">
        <SubmitButton name="outcome" value="completed">{t("servicesModule.dispute.completed")}</SubmitButton>
        <SubmitButton name="outcome" value="closed" variant="secondary">{t("servicesModule.dispute.closed")}</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function FeedbackForm({ id }: { id: string }) {
  const { t } = useTranslation();
  const [rating, setRating] = useState(0);
  return (
    <ActionForm action={submitFeedbackAction} className="flex flex-col gap-4">
      {(errors) => (
        <>
          <input type="hidden" name="id" value={id} />
          <fieldset>
            <legend className="text-sm font-medium text-ink-800">{t("servicesModule.feedback.rating")}</legend>
            <div className="mt-1 -ml-2 flex">
              {[1, 2, 3, 4, 5].map((value) => (
                <label key={value} className={cn("flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl has-focus-visible:ring-2 has-focus-visible:ring-brand-500", value <= rating ? "text-amber-500" : "text-slate-300 hover:text-slate-400")}>
                  <input type="radio" name="rating" value={value} checked={rating === value} onChange={() => setRating(value)} className="sr-only" aria-label={t("servicesModule.feedback.stars", { count: value })} />
                  <Star aria-hidden className="h-6 w-6 fill-current" />
                </label>
              ))}
            </div>
            {errors.rating && <p role="alert" className="mt-1.5 text-xs text-red-600">{errors.rating}</p>}
          </fieldset>
          <Textarea id="comment" name="comment" optional rows={3} maxLength={1500} label={t("servicesModule.feedback.comment")} helperText={t("servicesModule.feedback.help")} />
          <SubmitButton className="self-start">{t("servicesModule.feedback.send")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
