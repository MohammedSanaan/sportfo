"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { buttonClass } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";

export default function WorkspaceError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useTranslation();
  useEffect(() => console.error(error), [error]);
  return (
    <EmptyState
      icon={TriangleAlert}
      title={t("workspace.error.title")}
      description={t("workspace.error.description")}
      action={<button type="button" onClick={reset} className={buttonClass()}>{t("workspace.error.retry")}</button>}
    />
  );
}
