"use client";

import { Flag } from "lucide-react";
import { useTranslation } from "@/i18n/LocaleProvider";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "./ActionForm";
import { Dialog } from "./Dialog";
import { reportContentAction } from "./report-action";

const CATEGORIES = ["safeguarding", "abuse", "impersonation", "misinformation", "spam", "fraud", "other"];

export function ReportButton({ entityType, entityId }: { entityType: string; entityId: string }) {
  const { t } = useTranslation();
  return (
    <Dialog
      trigger={<><Flag aria-hidden className="h-4 w-4" />{t("workspace.report.trigger")}</>}
      triggerVariant="quiet"
      title={t("workspace.report.title")}
      description={t("workspace.report.description")}
    >
      {(close) => (
        <ActionForm action={reportContentAction} onSuccess={close} resetOnSuccess className="flex flex-col gap-4">
          <input type="hidden" name="entityType" value={entityType} />
          <input type="hidden" name="entityId" value={entityId} />
          <Select
            id={`report-${entityId}`}
            name="category"
            required
            defaultValue=""
            label={t("workspace.report.category")}
            placeholder={t("workspace.report.choose")}
            options={CATEGORIES.map((value) => ({ value, label: t(`workspace.report.categories.${value}`) }))}
          />
          <Textarea id={`report-details-${entityId}`} name="details" maxLength={4000} label={t("workspace.report.details")} />
          <SubmitButton>{t("workspace.report.submit")}</SubmitButton>
        </ActionForm>
      )}
    </Dialog>
  );
}
