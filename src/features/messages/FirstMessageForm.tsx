"use client";

import { useState } from "react";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { startConversationAction } from "./actions";

export function FirstMessageForm({ to, type, id, messageId: initialId }: { to: string; type: string; id: string; messageId: string }) {
  const { t } = useTranslation();
  // One id for the life of the form, so submitting twice sends once.
  const [messageId] = useState(initialId);
  return (
    <ActionForm action={startConversationAction} className="flex flex-col gap-4">
      {(errors) => (
        <>
          <input type="hidden" name="to" value={to} />
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="messageId" value={messageId} />
          <Textarea id="first-message" name="body" rows={5} maxLength={4000} label={t("messagesModule.contact.first")} placeholder={t("messagesModule.contact.placeholder")} error={errors.body} />
          <SubmitButton className="self-start">{t("messagesModule.contact.send")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
