"use client";

import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { buttonClass } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";
import { changePostingStatusAction, duplicatePostingAction } from "../actions";
import { availableActions, isEditable, managePath, type PostingKind } from "../posting";
import { useAnnouncedAction } from "./use-announced-action";

interface PostingActionsProps { id: string; kind: PostingKind; orgSlug: string; status: string; canSubmit: boolean }

export function PostingActions({ id, kind, orgSlug, status, canSubmit }: PostingActionsProps) {
  const { t } = useTranslation();
  const changeStatus = useAnnouncedAction(changePostingStatusAction);
  const hidden = (
    <>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="orgSlug" value={orgSlug} />
    </>
  );
  const confirmFor: Record<string, string | undefined> = { close: t("opportunitiesModule.manage.closeConfirm"), archive: t("opportunitiesModule.manage.archiveConfirm") };
  return (
    <>
      {isEditable(status) && <Link href={managePath(orgSlug, kind, id, "edit")} className={buttonClass("secondary")}>{t("opportunitiesModule.manage.edit")}</Link>}
      {availableActions(status).filter((action) => canSubmit || (action !== "submit" && action !== "resume")).map((action) => (
        <ActionForm key={action} action={changeStatus} confirm={confirmFor[action]}>
          {hidden}
          <input type="hidden" name="action" value={action} />
          <SubmitButton variant={action === "submit" || action === "resume" ? "primary" : "secondary"}>{t(`opportunitiesModule.manage.${action}`)}</SubmitButton>
        </ActionForm>
      ))}
      <ActionForm action={duplicatePostingAction}>
        {hidden}
        <SubmitButton variant="quiet">{t("opportunitiesModule.manage.duplicate")}</SubmitButton>
      </ActionForm>
    </>
  );
}
