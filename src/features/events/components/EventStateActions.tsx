"use client";

import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import type { ButtonVariant } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";
import { eventStateAction } from "../actions";

interface StepProps { eventId: string; orgSlug: string; step: string; label: string; variant?: ButtonVariant; confirm?: string }

function Step({ eventId, orgSlug, step, label, variant = "secondary", confirm }: StepProps) {
  return (
    <ActionForm action={eventStateAction} confirm={confirm}>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <SubmitButton name="step" value={step} variant={variant}>{label}</SubmitButton>
    </ActionForm>
  );
}

export function EventStateActions({ eventId, orgSlug, status, hasStarted, wasPublished }: { eventId: string; orgSlug: string; status: string; hasStarted: boolean; wasPublished: boolean }) {
  const { t } = useTranslation();
  const o = (key: string) => t(`eventsModule.overview.${key}`);
  const shared = { eventId, orgSlug };
  return (
    <>
      {["draft", "rejected"].includes(status) && <Step {...shared} step="submit" label={o("submit")} variant="primary" />}
      {status === "in_review" && <Step {...shared} step="recall" label={o("recall")} />}
      {["draft", "rejected"].includes(status) && !wasPublished && <Step {...shared} step="delete" label={o("delete")} variant="danger" confirm={o("deleteConfirm")} />}
      {status === "published" && hasStarted && <Step {...shared} step="complete" label={o("complete")} variant="primary" />}
      {status === "published" && (
        <Dialog trigger={o("cancel")} triggerVariant="danger" title={o("cancelTitle")} description={o("cancelDescription")}>
          {(close) => (
            <ActionForm action={eventStateAction} onSuccess={close} className="flex flex-col gap-5">
              <input type="hidden" name="eventId" value={eventId} />
              <Textarea id="cancel-reason" name="reason" required maxLength={1000} label={o("cancelReason")} />
              <SubmitButton name="step" value="cancel" variant="danger">{o("cancelSubmit")}</SubmitButton>
            </ActionForm>
          )}
        </Dialog>
      )}
    </>
  );
}
