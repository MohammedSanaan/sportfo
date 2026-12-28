"use client";

import { useState } from "react";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { cn } from "@/lib/cn";
import { useTranslation } from "@/i18n/LocaleProvider";
import { requestServiceAction } from "../actions";

export interface SlotDay { key: string; label: string; slots: Array<{ iso: string; label: string }> }

interface RequestFormProps {
  listingId: string;
  days: SlotDay[];
  sports: string[];
  people: Array<{ value: string; label: string }>;
}

const CHIP = "flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-border-default bg-surface px-3 text-sm font-medium text-ink-800 transition-colors hover:border-border-strong has-checked:border-brand-600 has-checked:bg-brand-600 has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-brand-500 has-focus-visible:ring-offset-2";

export function RequestForm({ listingId, days, sports, people }: RequestFormProps) {
  const { t } = useTranslation();
  const [kind, setKind] = useState(days.length > 0 ? "slot" : "enquiry");
  const [dayKey, setDayKey] = useState(days[0]?.key);
  const day = days.find((item) => item.key === dayKey) ?? days[0];
  return (
    <ActionForm action={requestServiceAction} className="flex flex-col gap-5">
      {(errors) => (
        <>
          <input type="hidden" name="listingId" value={listingId} />
          {people.length > 1 && <Select id="request-for" name="for" label={t("servicesModule.request.for")} defaultValue={people[0].value} options={people} />}
          {days.length > 0 && (
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-ink-800">{t("servicesModule.request.kind")}</legend>
              <div className="grid grid-cols-2 gap-2">
                {(["slot", "enquiry"] as const).map((value) => (
                  <label key={value} className={CHIP}>
                    <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} className="sr-only" />
                    {t(`servicesModule.request.kinds.${value}`)}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {kind === "slot" && day && (
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-ink-800">{t("servicesModule.request.time")}</legend>
              <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pt-1 pb-3" role="group" aria-label={t("servicesModule.request.day")}>
                {days.map((item) => (
                  <button key={item.key} type="button" aria-pressed={item.key === day.key} onClick={() => setDayKey(item.key)}
                    className={cn("min-h-11 shrink-0 rounded-xl border px-3.5 text-sm font-medium", item.key === day.key ? "border-brand-500 bg-brand-50 text-brand-700" : "border-border-default text-ink-600 hover:border-border-strong")}>
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2" key={day.key}>
                {day.slots.map((slot) => (
                  <label key={slot.iso} className={CHIP}>
                    <input type="radio" name="preferredStart" value={slot.iso} className="sr-only" />
                    {slot.label}
                  </label>
                ))}
              </div>
              <p className="mt-2 text-xs text-ink-500">{t("servicesModule.request.zone")}</p>
              {errors.preferredStart && <p role="alert" className="mt-1.5 text-xs text-red-600">{errors.preferredStart}</p>}
            </fieldset>
          )}
          {sports.length > 1 && <Select id="request-sport" name="sport" optional label={t("servicesModule.request.sport")} placeholder={t("servicesModule.form.choose")} defaultValue="" options={sports.map((sport) => ({ value: sport, label: sport }))} />}
          {sports.length === 1 && <input type="hidden" name="sport" value={sports[0]} />}
          <Textarea id="request-message" name="message" maxLength={2000} label={t("servicesModule.request.message")} helperText={t("servicesModule.request.messageHelp")} error={errors.message} />
          <p className="rounded-xl bg-surface-muted px-4 py-3 text-sm leading-relaxed text-ink-600">{t("servicesModule.request.notBooking")}</p>
          <SubmitButton>{t("servicesModule.request.send")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
