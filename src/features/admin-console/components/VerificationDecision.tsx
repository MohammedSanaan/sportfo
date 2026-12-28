"use client";

import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { decideVerificationAction } from "../actions";

export function VerificationDecision({ id, status, today }: { id: string; status: string; today: string }) {
  const { t } = useTranslation();
  const text = (key: string) => t(`adminModule.verification.decide.${key}`);
  if (status === "verified") {
    return (
      <ActionForm action={decideVerificationAction} confirm={text("revokeConfirm")} className="flex flex-col gap-4">
        {(errors) => (
          <>
            <input type="hidden" name="id" value={id} />
            <Textarea id="decision-note" name="note" rows={3} maxLength={2000} label={text("note")} error={errors.note} />
            <SubmitButton variant="danger" name="decision" value="revoked">{text("revoke")}</SubmitButton>
          </>
        )}
      </ActionForm>
    );
  }
  return (
    <ActionForm action={decideVerificationAction} className="flex flex-col gap-5">
      {(errors) => (
        <>
          <input type="hidden" name="id" value={id} />
          <Textarea id="decision-note" name="note" rows={4} maxLength={2000} label={text("note")} helperText={text("noteHint")} error={errors.note} />
          <Input id="decision-expires" name="expires" type="date" min={today} optional label={text("expires")} helperText={text("expiresHint")} error={errors.expires} />
          <div className="flex flex-col gap-2.5">
            <SubmitButton name="decision" value="verified">{text("verify")}</SubmitButton>
            <div className="grid grid-cols-2 gap-2.5">
              <SubmitButton variant="secondary" name="decision" value="clarification" className="px-3">{text("clarify")}</SubmitButton>
              <SubmitButton variant="danger" name="decision" value="rejected" className="px-3">{text("reject")}</SubmitButton>
            </div>
            {status === "submitted" && <SubmitButton variant="quiet" name="decision" value="under_review">{text("start")}</SubmitButton>}
          </div>
        </>
      )}
    </ActionForm>
  );
}
