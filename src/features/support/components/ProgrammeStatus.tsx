"use client";

import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { setProgrammeStatusAction } from "../actions";

const NEXT: Record<string, Array<[to: string, label: string]>> = {
  draft: [["in_review", "submit"], ["archived", "archive"]],
  rejected: [["in_review", "resubmit"], ["archived", "archive"]],
  in_review: [["draft", "withdraw"]],
  published: [["closed", "close"]],
  closed: [["published", "reopen"], ["archived", "archive"]],
};

export function ProgrammeStatus({ id, status }: { id: string; status: string }) {
  const { t } = useTranslation();
  return (NEXT[status] ?? []).map(([to, label]) => (
    <ActionForm key={to} action={setProgrammeStatusAction} confirm={to === "archived" ? t("supportModule.manage.archiveConfirm") : undefined}>
      <input type="hidden" name="id" value={id} />
      <SubmitButton name="status" value={to} variant={to === "archived" ? "quiet" : "secondary"}>{t(`supportModule.manage.${label}`)}</SubmitButton>
    </ActionForm>
  ));
}
