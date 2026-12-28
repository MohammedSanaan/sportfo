"use client";

import Link from "next/link";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import type { ButtonVariant } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";
import type { Database } from "@/types/supabase";
import { saveGoalAction, saveNeedAction } from "../actions";
import { GOAL_CATEGORIES, GOAL_STATUSES, NEED_CATEGORIES, NEED_STATUSES } from "../validation";
import { Choice, ChoiceGroup } from "./Choice";

type Goal = Database["public"]["Tables"]["goals"]["Row"];
type Need = Database["public"]["Tables"]["support_needs"]["Row"];

export function GoalDialog({ goal, variant = "quiet" }: { goal?: Goal; variant?: ButtonVariant }) {
  const { t } = useTranslation();
  const g = (key: string) => t(`profileModule.goals.${key}`);
  const id = goal?.id ?? "new-goal";
  return (
    <Dialog trigger={goal ? t("profileModule.edit") : g("addGoal")} triggerVariant={variant} title={g(goal ? "editGoal" : "addGoal")}>
      {(close) => (
        <ActionForm action={saveGoalAction} onSuccess={close} resetOnSuccess={!goal} className="flex flex-col gap-4">
          {(errors) => (
            <>
              {goal && <input type="hidden" name="id" value={goal.id} />}
              <Input id={`title-${id}`} name="title" required maxLength={160} defaultValue={goal?.title} label={g("goalTitle")} helperText={g("goalTitleHint")} error={errors.title} />
              <Select id={`category-${id}`} name="category" defaultValue={goal?.category ?? "performance"} label={g("category")} options={GOAL_CATEGORIES.map((value) => ({ value, label: g(`categories.${value}`) }))} />
              <Input id={`target-${id}`} name="targetDate" type="date" optional defaultValue={goal?.target_date ?? ""} label={g("targetDate")} helperText={g("targetDateHint")} error={errors.targetDate} />
              {goal && (
                <>
                  <Input id={`progress-${id}`} name="progress" type="number" inputMode="numeric" min={0} max={100} defaultValue={goal.progress} label={g("progress")} error={errors.progress} />
                  <Select id={`status-${id}`} name="status" defaultValue={goal.status} label={g("status")} options={GOAL_STATUSES.map((value) => ({ value, label: g(`statuses.${value}`) }))} />
                </>
              )}
              <Textarea id={`details-${id}`} name="details" rows={3} maxLength={2000} optional defaultValue={goal?.details ?? ""} label={g("details")} />
              <SubmitButton>{t(goal ? "workspace.save" : "profileModule.goals.addGoal")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}

export function NeedDialog({ need, needsConsent, variant = "quiet" }: { need?: Need; needsConsent: boolean; variant?: ButtonVariant }) {
  const { t } = useTranslation();
  const g = (key: string) => t(`profileModule.goals.${key}`);
  const id = need?.id ?? "new-need";
  return (
    <Dialog trigger={need ? t("profileModule.edit") : g("addNeed")} triggerVariant={variant} title={g(need ? "editNeed" : "addNeed")}>
      {(close) => (
        <ActionForm action={saveNeedAction} onSuccess={close} resetOnSuccess={!need} className="flex flex-col gap-4">
          {(errors) => (
            <>
              {need && <input type="hidden" name="id" value={need.id} />}
              <Input id={`title-${id}`} name="title" required maxLength={160} defaultValue={need?.title} label={g("needTitle")} helperText={g("needTitleHint")} error={errors.title} />
              <Select id={`category-${id}`} name="category" defaultValue={need?.category ?? ""} required label={g("category")} error={errors.category} options={NEED_CATEGORIES.map((value) => ({ value, label: g(`needCategories.${value}`) }))} />
              <Input id={`amount-${id}`} name="amount" inputMode="numeric" optional defaultValue={need?.amount_inr ?? ""} label={g("amount")} error={errors.amount} />
              <Textarea id={`details-${id}`} name="details" rows={3} maxLength={2000} optional defaultValue={need?.details ?? ""} label={g("details")} />
              {need && <Select id={`status-${id}`} name="status" defaultValue={need.status} label={g("status")} options={NEED_STATUSES.map((value) => ({ value, label: g(`needStatuses.${value}`) }))} />}
              <ChoiceGroup legend={g("whoSees")} className="-mx-3">
                <Choice type="radio" name="visibility" value="private" defaultChecked={need?.visibility !== "sponsors"} label={g("visibilityPrivate")} />
                <Choice type="radio" name="visibility" value="sponsors" disabled={needsConsent} defaultChecked={need?.visibility === "sponsors"} label={g("visibilitySponsors")}
                  hint={needsConsent
                    ? <>{t("profileModule.consentNeeded")} <Link href="/workspace/guardian" className="font-semibold text-brand-700 underline underline-offset-2">{t("profileModule.familyLink")}</Link></>
                    : g("visibilityHint")} />
              </ChoiceGroup>
              <SubmitButton>{t(need ? "workspace.save" : "profileModule.goals.addNeed")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}
