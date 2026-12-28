"use client";

import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import type { ButtonVariant } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";
import { setServiceStatusAction } from "../actions";

const NEXT: Record<string, Array<{ to: string; label: string; variant: ButtonVariant }>> = {
  draft: [{ to: "in_review", label: "submit", variant: "secondary" }, { to: "archived", label: "archive", variant: "quiet" }],
  rejected: [{ to: "in_review", label: "resubmit", variant: "secondary" }, { to: "archived", label: "archive", variant: "quiet" }],
  in_review: [{ to: "draft", label: "withdraw", variant: "secondary" }],
  published: [{ to: "paused", label: "pause", variant: "secondary" }, { to: "archived", label: "archive", variant: "quiet" }],
  paused: [{ to: "published", label: "resume", variant: "secondary" }, { to: "archived", label: "archive", variant: "quiet" }],
  archived: [{ to: "draft", label: "restore", variant: "secondary" }],
};

export function StatusForm({ id, status }: { id: string; status: string }) {
  const { t } = useTranslation();
  return (
    <>
      {(NEXT[status] ?? []).map((step) => (
        <ActionForm key={step.to} action={setServiceStatusAction} confirm={step.to === "archived" ? t("servicesModule.listings.archiveConfirm") : undefined}>
          <input type="hidden" name="id" value={id} />
          <SubmitButton name="status" value={step.to} variant={step.variant}>{t(`servicesModule.listings.${step.label}`)}</SubmitButton>
        </ActionForm>
      ))}
    </>
  );
}
