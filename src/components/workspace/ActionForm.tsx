"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import type { ActionResult } from "@/lib/actions/result";
import { useToast } from "./Toaster";
import { buttonClass, type ButtonVariant } from "./button-class";

type FormAction = (previous: ActionResult, form: FormData) => Promise<ActionResult>;

interface ActionFormProps {
  action: FormAction;
  /** Render prop so fields can show their own errors: errors.fieldName */
  children: ReactNode | ((errors: Record<string, string>) => ReactNode);
  className?: string;
  /** Clear the fields after success (for "add another" forms). */
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
  /** Ask before submitting; for destructive or privacy-sensitive actions. */
  confirm?: string;
}

const PendingContext = createContext(false);

// The one form wrapper for Server Actions. Keeps what was typed when the
// server rejects it (React 19 otherwise resets uncontrolled fields after
// every action), announces the outcome, and focuses the first bad field.
export function ActionForm({ action, children, className, resetOnSuccess, onSuccess, confirm }: ActionFormProps) {
  const router = useRouter();
  const toast = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  // Success is handled here, not in an effect: when the action's refresh
  // removes this form from the page, its effects never run and the message
  // and redirect would be lost.
  const [result, submit, isPending] = useActionState<ActionResult, FormData>(async (previous, data) => {
    const outcome = await action(previous, data);
    if (outcome?.ok) {
      if (outcome.message) toast(outcome.message);
      if (resetOnSuccess) formRef.current?.reset();
      onSuccess?.();
      if (outcome.redirectTo) router.push(outcome.redirectTo);
    }
    return outcome;
  }, null);
  const handled = useRef<ActionResult>(null);

  useEffect(() => {
    if (!result || handled.current === result) return;
    handled.current = result;
    if (result.ok) return;
    const firstField = Object.keys(result.fieldErrors ?? {})[0];
    const field = firstField ? formRef.current?.elements.namedItem(firstField) : null;
    if (field instanceof HTMLElement) field.focus();
  }, [result]);

  const errors = result && !result.ok ? (result.fieldErrors ?? {}) : {};
  return (
    <form
      ref={formRef}
      className={className}
      aria-busy={isPending}
      // React replays `action` for a submit made before hydration; onSubmit
      // takes over afterwards so React doesn't reset the fields on failure.
      action={submit}
      onSubmit={(event) => {
        event.preventDefault();
        if (isPending || (confirm && !window.confirm(confirm))) return;
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const data = new FormData(event.currentTarget, submitter);
        startTransition(() => submit(data));
      }}
    >
      <PendingContext value={isPending}>{typeof children === "function" ? children(errors) : children}</PendingContext>
      {result && !result.ok && result.message && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{result.message}</p>
      )}
    </form>
  );
}

interface SubmitButtonProps {
  children: ReactNode;
  variant?: ButtonVariant;
  className?: string;
  /** Sent with the form, so one form can carry several decisions. */
  name?: string;
  value?: string;
}

export function SubmitButton({ children, variant = "primary", className, name, value }: SubmitButtonProps) {
  const isPending = useContext(PendingContext);
  return (
    <button type="submit" name={name} value={value} disabled={isPending} className={buttonClass(variant, className)}>
      {isPending && <LoaderCircle aria-hidden className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}
