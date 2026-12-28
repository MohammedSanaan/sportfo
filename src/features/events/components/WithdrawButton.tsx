"use client";

import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { withdrawAction } from "../actions";

export function WithdrawButton({ registrationId }: { registrationId: string }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={withdrawAction} confirm={t("eventsModule.confirmation.withdrawConfirm")}>
      <input type="hidden" name="registrationId" value={registrationId} />
      <SubmitButton variant="danger" className="w-full">{t("eventsModule.confirmation.withdraw")}</SubmitButton>
    </ActionForm>
  );
}
