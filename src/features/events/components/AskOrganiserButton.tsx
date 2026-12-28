"use client";

import { MessageCircle } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import type { ButtonVariant } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";
import { askOrganiserAction } from "../actions";

export function AskOrganiserButton({ eventId, variant = "secondary", className }: { eventId: string; variant?: ButtonVariant; className?: string }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={askOrganiserAction} className={className}>
      <input type="hidden" name="eventId" value={eventId} />
      <SubmitButton variant={variant} className="w-full">
        <MessageCircle aria-hidden className="h-4 w-4" />
        {t("eventsModule.common.askOrganiser")}
      </SubmitButton>
    </ActionForm>
  );
}
