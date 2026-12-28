"use client";

import type { ReactNode } from "react";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import type { ButtonVariant } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";
import type { ActionResult } from "@/lib/actions/result";

interface ReasonDialogProps {
  /** Unique on the page; used for field ids. */
  id: string;
  action: (previous: ActionResult, form: FormData) => Promise<ActionResult>;
  hidden: Record<string, string>;
  trigger: ReactNode;
  triggerVariant?: ButtonVariant;
  triggerClassName?: string;
  title: string;
  description?: string;
  reasonHint?: string;
  submit: string;
  submitVariant?: ButtonVariant;
  children?: (errors: Record<string, string>) => ReactNode;
}

/** The console's standard "do this, and say why" dialog. */
export function ReasonDialog({ id, action, hidden, trigger, triggerVariant, triggerClassName, title, description, reasonHint, submit, submitVariant, children }: ReasonDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog trigger={trigger} triggerVariant={triggerVariant} triggerClassName={triggerClassName} title={title} description={description}>
      {(close) => (
        <ActionForm action={action} onSuccess={close} resetOnSuccess className="flex flex-col gap-4">
          {(errors) => (
            <>
              {Object.entries(hidden).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
              {children?.(errors)}
              <Textarea id={`${id}-reason`} name="reason" rows={3} maxLength={2000} label={t("adminModule.reason")} helperText={reasonHint ?? t("adminModule.reasonAudit")} error={errors.reason} />
              <SubmitButton variant={submitVariant}>{submit}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}
