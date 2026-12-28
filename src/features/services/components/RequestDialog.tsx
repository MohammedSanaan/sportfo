"use client";

import { Dialog } from "@/components/workspace/Dialog";
import { useTranslation } from "@/i18n/LocaleProvider";
import { RequestForm } from "./RequestForm";

export function RequestDialog(props: Parameters<typeof RequestForm>[0]) {
  const { t } = useTranslation();
  return (
    <Dialog trigger={t("servicesModule.detail.request")} triggerVariant="primary" triggerClassName="w-full" title={t("servicesModule.request.title")}>
      {() => <RequestForm {...props} />}
    </Dialog>
  );
}
