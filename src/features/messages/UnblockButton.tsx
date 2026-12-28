"use client";

import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { unblockMemberAction } from "./actions";

export function UnblockButton({ userId }: { userId: string }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={unblockMemberAction}>
      <input type="hidden" name="userId" value={userId} />
      <SubmitButton variant="secondary">{t("messagesModule.blocked.unblock")}</SubmitButton>
    </ActionForm>
  );
}
