"use client";

import { useState } from "react";
import Link from "next/link";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { cn } from "@/lib/cn";
import { registerAction } from "../actions";
import type { Person } from "../queries";

interface RegisterFormProps {
  eventSlug: string;
  termsVersion: number;
  people: Person[];
  categories: Array<{ id: string; name: string; rules: string; fee: number; feeText: string; isFull: boolean; isClosed: boolean }>;
}

const OPTION = "flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border border-border-default bg-surface px-4 py-3.5 transition-colors has-checked:border-brand-600 has-checked:bg-brand-50 has-focus-visible:ring-2 has-focus-visible:ring-brand-500";
const RADIO = "mt-0.5 h-5 w-5 shrink-0 accent-brand-600";

export function RegisterForm({ eventSlug, termsVersion, people, categories }: RegisterFormProps) {
  const { t } = useTranslation();
  const [participant, setParticipant] = useState(people[0].id);
  const [category, setCategory] = useState(categories.length === 1 && !categories[0].isClosed ? categories[0].id : "");
  const person = people.find((item) => item.id === participant) ?? people[0];
  const fee = categories.find((item) => item.id === category);

  return (
    <ActionForm action={registerAction} className="flex flex-col gap-8">
      {(errors) => (
        <>
          <input type="hidden" name="termsVersion" value={termsVersion} />
          {people.length > 1 ? (
            <fieldset className="flex flex-col gap-2.5">
              <legend className="mb-2.5 font-semibold text-ink-900">{t("eventsModule.register.who")}</legend>
              {people.map((item) => (
                <label key={item.id} className={OPTION}>
                  <input type="radio" name="participant" value={item.id} checked={participant === item.id} onChange={() => setParticipant(item.id)} className={RADIO} />
                  <span className="text-sm font-medium text-ink-900">{t(item.isChild ? "eventsModule.register.child" : "eventsModule.register.me", { name: item.name })}</span>
                </label>
              ))}
            </fieldset>
          ) : <input type="hidden" name="participant" value={people[0].id} />}

          {!person.hasConsent ? (
            <div className="rounded-xl bg-amber-50 px-4 py-3.5 text-sm text-amber-900">
              <p>{t(person.isChild ? "eventsModule.register.childConsentMissing" : "eventsModule.register.minorConsentMissing", { name: person.name })}</p>
              <Link href="/workspace/guardian" className="mt-2 inline-flex min-h-11 items-center font-semibold underline">{t("eventsModule.register.openGuardian")}</Link>
            </div>
          ) : (
            <>
              <fieldset className="flex flex-col gap-2.5" aria-describedby={errors.category ? "category-error" : undefined}>
                <legend className="mb-2.5 font-semibold text-ink-900">{t("eventsModule.register.category")}</legend>
                {categories.map((item) => (
                  <label key={item.id} className={cn(OPTION, item.isClosed && "cursor-not-allowed opacity-60")}>
                    <input type="radio" name="category" value={item.id} disabled={item.isClosed} checked={category === item.id} onChange={() => setCategory(item.id)} className={RADIO} />
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block font-medium text-ink-900">{item.name}</span>
                      <span className="mt-0.5 block text-ink-600">
                        {item.rules}
                        {item.isClosed ? ` · ${t("eventsModule.detail.full")}` : item.isFull ? ` · ${t("eventsModule.register.joinWaitlist")}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-ink-900">{item.feeText}</span>
                  </label>
                ))}
                {errors.category && <p id="category-error" role="alert" className="text-sm text-red-700">{errors.category}</p>}
              </fieldset>

              <Textarea id="note" name="note" rows={3} maxLength={500} optional label={t("eventsModule.register.note")} helperText={t("eventsModule.register.noteHelp")} />

              <div className="text-sm leading-relaxed text-ink-600">
                <p className="font-semibold text-ink-900">{t("eventsModule.register.sharedTitle")}</p>
                <p className="mt-1">{t("eventsModule.register.shared")}</p>
              </div>

              <div>
                <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm font-medium text-ink-900">
                  <input type="checkbox" name="terms" aria-describedby={errors.terms ? "terms-error" : undefined} aria-invalid={errors.terms ? true : undefined} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
                  <span>{t("eventsModule.register.terms", { version: termsVersion })}</span>
                </label>
                {errors.terms && <p id="terms-error" role="alert" className="mt-1 text-sm text-red-700">{errors.terms}</p>}
                <p className="mt-1 ml-8 text-sm text-ink-600">
                  <Link href={`/events/${eventSlug}#terms`} target="_blank" className="inline-flex min-h-6 items-center font-medium text-brand-700 underline">{t("eventsModule.register.readTerms")}</Link>
                  {person.isChild && <span className="block">{t("eventsModule.register.termsChild")}</span>}
                </p>
              </div>

              <div className="flex flex-col gap-3">
                {fee && fee.fee > 0 && <p className="text-sm text-ink-600">{t("eventsModule.register.fee", { amount: fee.feeText })}</p>}
                <SubmitButton className="w-full sm:w-fit sm:min-w-44">{t("eventsModule.register.submit")}</SubmitButton>
              </div>
            </>
          )}
        </>
      )}
    </ActionForm>
  );
}
