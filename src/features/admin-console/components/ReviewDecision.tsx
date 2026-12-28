"use client";

import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { decideReviewAction } from "../actions";
import { ReasonDialog } from "./ReasonDialog";

export function ReviewDecision({ id, status }: { id: string; status: string }) {
  const { t } = useTranslation();
  const ask = status === "approved" ? "remove" : status === "pending" ? "reject" : null;
  return (
    <div className="flex flex-wrap items-start gap-2">
      {status !== "approved" && (
        <ActionForm action={decideReviewAction}>
          <input type="hidden" name="id" value={id} />
          <SubmitButton name="decision" value="approved" variant={status === "pending" ? "primary" : "secondary"}>{t(`adminModule.review.${status === "pending" ? "approve" : "republish"}`)}</SubmitButton>
        </ActionForm>
      )}
      {ask && (
        <ReasonDialog
          id={`review-${id}`}
          action={decideReviewAction}
          hidden={{ id, decision: ask === "remove" ? "removed" : "rejected" }}
          trigger={t(`adminModule.review.${ask}`)}
          triggerVariant="danger"
          title={t(`adminModule.review.${ask}Title`)}
          description={t(`adminModule.review.${ask}Description`)}
          reasonHint=""
          submit={t(`adminModule.review.${ask}`)}
          submitVariant="danger"
        />
      )}
    </div>
  );
}
