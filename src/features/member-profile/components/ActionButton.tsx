"use client";

import type { ReactNode } from "react";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import type { ButtonVariant } from "@/components/workspace/button-class";
import type { ActionResult } from "@/lib/actions/result";

interface ActionButtonProps {
  action: (previous: ActionResult, form: FormData) => Promise<ActionResult>;
  fields?: Record<string, string>;
  variant?: ButtonVariant;
  className?: string;
  confirm?: string;
  children: ReactNode;
}

/** A single button that runs one Server Action. */
export function ActionButton({ action, fields = {}, variant = "secondary", className, confirm, children }: ActionButtonProps) {
  return (
    <ActionForm action={action} confirm={confirm}>
      {Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <SubmitButton variant={variant} className={className}>{children}</SubmitButton>
    </ActionForm>
  );
}
