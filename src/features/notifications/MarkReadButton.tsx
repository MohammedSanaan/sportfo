"use client";

import { Check } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { markReadAction } from "./actions";

/** Without an id it marks everything read. */
export function MarkReadButton({ id }: { id?: string }) {
  const { t } = useTranslation();
  if (!id) return <ActionForm action={markReadAction}><SubmitButton variant="secondary">{t("messagesModule.notifications.markAll")}</SubmitButton></ActionForm>;
  return (
    <ActionForm action={markReadAction}>
      <input type="hidden" name="id" value={id} />
      <SubmitButton variant="quiet" className="w-11 px-0!">
        <Check aria-hidden className="h-4 w-4" />
        <span className="sr-only">{t("messagesModule.notifications.markRead")}</span>
      </SubmitButton>
    </ActionForm>
  );
}
