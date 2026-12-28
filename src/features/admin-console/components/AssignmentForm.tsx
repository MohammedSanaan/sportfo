"use client";

import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { assignVerificationAction, triageReportAction } from "../actions";

export function AssignmentForm({ kind, id, assignee, isMine }: { kind: "verification" | "report"; id: string; assignee: string | null; isMine: boolean }) {
  const { t } = useTranslation();
  const status = isMine ? t("adminModule.assignee.you") : assignee ? t("adminModule.assignee.other", { name: assignee }) : t("adminModule.assignee.nobody");
  const label = t(`adminModule.assignee.${isMine ? "release" : assignee ? "takeOver" : "take"}`);
  return (
    <ActionForm action={kind === "verification" ? assignVerificationAction : triageReportAction}>
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-ink-800">{status}</p>
        {kind === "verification"
          ? <SubmitButton variant="secondary" name="assign" value={String(!isMine)}>{label}</SubmitButton>
          : <SubmitButton variant="secondary" name="action" value={isMine ? "release" : "assign"}>{label}</SubmitButton>}
      </div>
    </ActionForm>
  );
}
