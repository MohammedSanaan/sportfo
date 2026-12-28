"use client";

import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { respondToClarificationAction, withdrawVerificationAction } from "../actions";
import { EvidencePicker, type VaultDocument } from "./EvidencePicker";

export function ReplyForm({ requestId, documents }: { requestId: string; documents: VaultDocument[] }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={respondToClarificationAction} className="flex flex-col gap-6">
      {(errors) => (
        <>
          <input type="hidden" name="requestId" value={requestId} />
          <Textarea id="reply" name="response" maxLength={4000} label={t("verificationModule.detail.reply")} error={errors.response} />
          <EvidencePicker documents={documents} label={t("verificationModule.detail.replyEvidence")} optional />
          <SubmitButton className="self-start">{t("verificationModule.detail.replySubmit")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function WithdrawForm({ requestId }: { requestId: string }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={withdrawVerificationAction} confirm={t("verificationModule.detail.withdrawConfirm")}>
      <input type="hidden" name="requestId" value={requestId} />
      <SubmitButton variant="danger">{t("verificationModule.detail.withdraw")}</SubmitButton>
    </ActionForm>
  );
}
