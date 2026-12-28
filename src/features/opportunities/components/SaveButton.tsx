"use client";

import { Bookmark } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { cn } from "@/lib/cn";
import { savePostingForLaterAction } from "../actions";
import { useAnnouncedAction } from "./use-announced-action";

export function SaveButton({ id, saved, className }: { id: string; saved: boolean; className?: string }) {
  const { t } = useTranslation();
  const action = useAnnouncedAction(savePostingForLaterAction);
  return (
    <ActionForm action={action} className={className}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="saved" value={saved ? "0" : "1"} />
      <SubmitButton variant="secondary" className="w-full">
        <Bookmark aria-hidden className={cn("h-4 w-4", saved && "fill-brand-600 text-brand-600")} />
        {t(saved ? "opportunitiesModule.detail.saved" : "opportunitiesModule.detail.save")}
      </SubmitButton>
    </ActionForm>
  );
}
