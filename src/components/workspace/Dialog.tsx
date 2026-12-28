"use client";

import { useId, type ReactNode } from "react";
import { X } from "lucide-react";
import { useTranslation } from "@/i18n/LocaleProvider";
import { buttonClass, type ButtonVariant } from "./button-class";

interface DialogProps {
  trigger: ReactNode;
  triggerVariant?: ButtonVariant;
  triggerClassName?: string;
  title: string;
  description?: string;
  /** Receives close() so a form can dismiss the dialog on success. */
  children: (close: () => void) => ReactNode;
}

// Native <dialog>: focus trapping, Escape and top-layer stacking come from
// the browser. Bottom sheet on phones, centred card from sm up.
export function Dialog({ trigger, triggerVariant = "secondary", triggerClassName, title, description, children }: DialogProps) {
  const { t } = useTranslation();
  const id = useId();
  const titleId = `${id}-title`;
  // Looked up by id rather than a ref so close() can be handed to children.
  const element = () => document.getElementById(id) as HTMLDialogElement | null;
  const close = () => element()?.close();
  return (
    <>
      <button type="button" onClick={() => element()?.showModal()} className={buttonClass(triggerVariant, triggerClassName)}>
        {trigger}
      </button>
      <dialog
        id={id}
        aria-labelledby={titleId}
        onClick={(event) => event.target === event.currentTarget && close()}
        className="workspace-dialog m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-surface p-0 text-left text-ink-900 shadow-2xl backdrop:bg-navy-950/50 sm:m-auto sm:max-w-lg sm:rounded-3xl"
      >
        <div className="p-6 sm:p-7">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 id={titleId} className="text-xl font-bold tracking-tight">{title}</h2>
              {description && <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{description}</p>}
            </div>
            <button type="button" onClick={close} aria-label={t("workspace.close")} className="-mt-1 -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-500 hover:bg-surface-muted">
              <X aria-hidden className="h-5 w-5" />
            </button>
          </div>
          {children(close)}
        </div>
      </dialog>
    </>
  );
}
