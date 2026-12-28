"use client";

import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import { useAnnouncedAction } from "@/features/opportunities/components/use-announced-action";
import { useTranslation } from "@/i18n/LocaleProvider";
import { withdrawApplicationAction } from "../actions";

export function WithdrawDialog({ id, orgName }: { id: string; orgName: string }) {
  const { t } = useTranslation();
  const withdraw = useAnnouncedAction(withdrawApplicationAction);
  return (
    <Dialog trigger={t("jobsModule.applications.withdraw")} triggerVariant="danger" triggerClassName="w-full" title={t("jobsModule.applications.withdrawTitle")} description={t("jobsModule.applications.withdrawBody", { org: orgName })}>
      {(close) => (
        <ActionForm action={withdraw} onSuccess={close} className="flex flex-col gap-4">
          <input type="hidden" name="id" value={id} />
          <Textarea id="withdraw-reason" name="reason" rows={3} optional maxLength={2000} label={t("jobsModule.applications.withdrawReason")} helperText={t("jobsModule.applications.withdrawReasonHint", { org: orgName })} />
          <SubmitButton variant="danger">{t("jobsModule.applications.withdraw")}</SubmitButton>
        </ActionForm>
      )}
    </Dialog>
  );
}
