"use client";

import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { blockMemberAction } from "@/features/messages/actions";
import { useTranslation } from "@/i18n/LocaleProvider";

export function BlockButton({ userId, name }: { userId: string; name: string }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={blockMemberAction} confirm={t("networkModule.people.blockConfirm", { name })}>
      <input type="hidden" name="userId" value={userId} />
      <SubmitButton variant="quiet" className="px-3! text-ink-600!">{t("networkModule.people.block")}</SubmitButton>
    </ActionForm>
  );
}
