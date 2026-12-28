"use client";

import { useRef, useState } from "react";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { buttonClass } from "@/components/workspace/button-class";
import { cn } from "@/lib/cn";
import { registerOrganisationAction } from "../actions";
import { ORG_KINDS, validateProfile, validateRepresentative, type FieldErrorKeys } from "../validation";
import { EvidenceField, type VaultDocument } from "./EvidenceField";
import { ProfileFields, RepresentativeFields } from "./OrgFields";
import { useModuleText } from "./use-module-text";

const STEPS = ["type", "details", "representative", "documents"] as const;

const CHECKS: Array<(get: (field: string) => string) => FieldErrorKeys> = [
  (get): FieldErrorKeys => { const { kind } = validateProfile(get); return kind ? { kind } : {}; },
  (get) => { const errors = validateProfile(get); delete errors.kind; return errors; },
  validateRepresentative,
];

export function RegisterWizard({ userId, documents }: { userId: string; documents: VaultDocument[] }) {
  const t = useModuleText();
  const [step, setStep] = useState(0);
  const [stepErrors, setStepErrors] = useState<FieldErrorKeys>({});
  const heading = useRef<HTMLHeadingElement>(null);

  function go(next: number) {
    setStepErrors({});
    setStep(next);
    requestAnimationFrame(() => heading.current?.focus());
  }

  function advance(form: HTMLFormElement) {
    const data = new FormData(form);
    const errors = CHECKS[step]((field) => String(data.get(field) ?? ""));
    const first = Object.keys(errors)[0];
    if (!first) return go(step + 1);
    setStepErrors(errors);
    const field = form.elements.namedItem(first);
    const target = field instanceof RadioNodeList ? field[0] : field;
    if (target instanceof HTMLElement) target.focus();
  }

  return (
    <ActionForm action={registerOrganisationAction} className="rounded-2xl border border-border-default bg-surface p-5 sm:p-8">
      {(serverErrors) => {
        const errors = { ...serverErrors, ...Object.fromEntries(Object.entries(stepErrors).map(([field, key]) => [field, t(`errors.${key}`)])) };
        return (
          <>
            <div className="mb-7">
              <p className="text-sm text-ink-500">{t("register.step", { current: step + 1, total: STEPS.length })}</p>
              <h2 ref={heading} tabIndex={-1} className="mt-1 text-lg font-semibold tracking-tight text-ink-900 outline-none">{t(`register.steps.${STEPS[step]}.title`)}</h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-500">{t(`register.steps.${STEPS[step]}.description`)}</p>
              <div aria-hidden className="mt-5 flex gap-1.5">
                {STEPS.map((name, index) => <span key={name} className={cn("h-1 flex-1 rounded-full transition-colors duration-200", index <= step ? "bg-brand-600" : "bg-border-default")} />)}
              </div>
            </div>

            <fieldset hidden={step !== 0} aria-label={t("register.steps.type.title")} aria-describedby={errors.kind ? "org-kind-error" : undefined}>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {ORG_KINDS.map((kind) => (
                  <label key={kind} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-border-default px-4 py-3 text-sm font-medium text-ink-800 transition-colors hover:border-border-strong has-checked:border-brand-600 has-checked:bg-brand-50 has-focus-visible:ring-2 has-focus-visible:ring-brand-500">
                    <input type="radio" name="kind" value={kind} className="h-4 w-4 accent-brand-600" />
                    {t(`kinds.${kind}`)}
                  </label>
                ))}
              </div>
              {errors.kind && <p id="org-kind-error" role="alert" className="mt-3 text-sm text-red-700">{errors.kind}</p>}
            </fieldset>
            <div className={step === 1 ? "flex flex-col gap-5" : "hidden"}><ProfileFields errors={errors} /></div>
            <div className={step === 2 ? "flex flex-col gap-5" : "hidden"}><RepresentativeFields errors={errors} /></div>
            <div className={step === 3 ? "flex flex-col gap-5" : "hidden"}>
              <EvidenceField userId={userId} documents={documents} />
              <Textarea id="org-statement" name="statement" label={t("fields.statement")} optional rows={3} maxLength={4000} />
              <p className="text-sm leading-relaxed text-ink-500">{t("register.later")}</p>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
              {step > 0 ? <button type="button" onClick={() => go(step - 1)} className={buttonClass("secondary")}>{t("register.back")}</button> : <span />}
              {step < STEPS.length - 1 ? (
                <button key="next" type="button" onClick={(event) => event.currentTarget.form && advance(event.currentTarget.form)} className={buttonClass()}>{t("register.continue")}</button>
              ) : (
                <SubmitButton key="submit">{t("register.submit")}</SubmitButton>
              )}
            </div>
          </>
        );
      }}
    </ActionForm>
  );
}
