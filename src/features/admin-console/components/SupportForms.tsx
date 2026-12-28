"use client";

import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import { useTranslation } from "@/i18n/LocaleProvider";
import { endSupportSessionAction, resolveAccountRequestAction, startSupportSessionAction } from "../actions";
import { ReasonDialog } from "./ReasonDialog";

export function StartSessionDialog({ memberId, maxMinutes }: { memberId: string; maxMinutes: number }) {
  const { t } = useTranslation();
  const options = [...new Set([15, 30, 60, 120, maxMinutes])].filter((minutes) => minutes <= maxMinutes).sort((a, b) => a - b);
  return (
    <ReasonDialog
      id="support" action={startSupportSessionAction} hidden={{ id: memberId }} trigger={t("adminModule.support.openAccess")} triggerVariant="primary"
      title={t("adminModule.support.openAccess")} description={t("adminModule.support.description")} reasonHint={t("adminModule.support.reasonHint")} submit={t("adminModule.support.start")}
    >
      {() => <Select id="support-minutes" name="minutes" defaultValue={String(options[0])} label={t("adminModule.support.minutes")} options={options.map((count) => ({ value: String(count), label: t("adminModule.support.minutesOption", { count }) }))} />}
    </ReasonDialog>
  );
}

export function EndSessionForm({ id }: { id: string }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={endSupportSessionAction}>
      <input type="hidden" name="id" value={id} />
      <SubmitButton variant="secondary">{t("adminModule.support.session.end")}</SubmitButton>
    </ActionForm>
  );
}

export function AccountRequestDialog({ id, status }: { id: string; status: string }) {
  const { t } = useTranslation();
  const text = (key: string) => t(`adminModule.support.requests.${key}`);
  return (
    <Dialog trigger={text("handle")} title={text("handleTitle")} description={text("completeHint")}>
      {(close) => (
        <ActionForm action={resolveAccountRequestAction} onSuccess={close} className="flex flex-col gap-4">
          {(errors) => (
            <>
              <input type="hidden" name="id" value={id} />
              <Textarea id={`request-${id}`} name="note" rows={3} maxLength={2000} label={text("note")} error={errors.note} />
              <SubmitButton name="status" value="completed">{text("complete")}</SubmitButton>
              <div className="flex flex-wrap gap-2.5">
                {status === "open" && <SubmitButton variant="secondary" name="status" value="in_progress">{text("progress")}</SubmitButton>}
                <SubmitButton variant="danger" name="status" value="declined">{text("decline")}</SubmitButton>
              </div>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}
