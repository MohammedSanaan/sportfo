"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Panel } from "@/components/workspace/Panel";
import { buttonClass } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";
import { isoToIndiaInput } from "@/lib/format-date";
import type { SelectOption } from "@/types/athlete";
import type { Database } from "@/types/supabase";
import { saveEventAction } from "../actions";

type EventRow = Database["public"]["Tables"]["events"]["Row"];
type CategoryRow = Database["public"]["Tables"]["event_categories"]["Row"];

interface EventFormProps {
  orgId: string;
  orgSlug: string;
  sports: SelectOption[];
  states: SelectOption[];
  contacts: SelectOption[];
  defaultContact: string;
  event?: EventRow & { event_categories: CategoryRow[]; joining_details: string | null };
}

const CHECK = "mt-0.5 h-5 w-5 shrink-0 accent-brand-600";

export function EventForm({ orgId, orgSlug, sports, states, contacts, defaultContact, event }: EventFormProps) {
  const { t } = useTranslation();
  const f = (key: string, vars?: Record<string, string | number>) => t(`eventsModule.form.${key}`, vars);
  const [isOnline, setIsOnline] = useState(event?.is_online ?? false);
  // Keys stay with their row when others are removed, so typed values do too.
  const [rows, setRows] = useState<Array<{ key: number; value?: CategoryRow }>>(
    () => event?.event_categories.map((value, key) => ({ key, value })) ?? [{ key: 0 }],
  );
  const [nextKey, setNextKey] = useState(rows.length);

  return (
    <ActionForm action={saveEventAction} className="flex max-w-3xl flex-col gap-6">
      {(errors) => (
        <>
          <input type="hidden" name="orgId" value={orgId} />
          <input type="hidden" name="orgSlug" value={orgSlug} />
          {event && <input type="hidden" name="eventId" value={event.id} />}

          <Panel title={f("basics")}>
            <div className="grid gap-5">
              <Input id="title" name="title" maxLength={160} defaultValue={event?.title} label={f("title")} error={errors.title} />
              <Select id="sport" name="sport" defaultValue={event?.sport ?? ""} label={f("sport")} placeholder={f("chooseSport")} options={sports} error={errors.sport} />
              <Input id="summary" name="summary" maxLength={240} optional defaultValue={event?.summary ?? ""} label={f("summary")} helperText={f("summaryHelp")} />
              <Textarea id="description" name="description" rows={6} maxLength={8000} defaultValue={event?.description ?? ""} label={f("description")} helperText={f("descriptionHelp")} />
            </div>
          </Panel>

          <Panel title={f("schedule")} description={f("scheduleHelp")}>
            <div className="grid gap-5 sm:grid-cols-2">
              <Input id="starts_at" name="starts_at" type="datetime-local" defaultValue={isoToIndiaInput(event?.starts_at)} label={f("starts")} error={errors.starts_at} />
              <Input id="ends_at" name="ends_at" type="datetime-local" defaultValue={isoToIndiaInput(event?.ends_at)} label={f("ends")} error={errors.ends_at} />
              <Input id="registration_closes_at" name="registration_closes_at" type="datetime-local" defaultValue={isoToIndiaInput(event?.registration_closes_at)} label={f("closes")} error={errors.registration_closes_at} />
              <Input id="registration_opens_at" name="registration_opens_at" type="datetime-local" optional defaultValue={isoToIndiaInput(event?.registration_opens_at)} label={f("opens")} helperText={f("opensHelp")} error={errors.registration_opens_at} />
            </div>
          </Panel>

          <Panel title={f("place")}>
            <fieldset className="flex flex-wrap gap-x-8 gap-y-1">
              <legend className="mb-1.5 text-sm font-medium text-ink-800">{f("mode")}</legend>
              {[false, true].map((online) => (
                <label key={String(online)} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
                  <input type="radio" name="mode" value={online ? "online" : "venue"} checked={isOnline === online} onChange={() => setIsOnline(online)} className="h-5 w-5 accent-brand-600" />
                  {f(online ? "online" : "inPerson")}
                </label>
              ))}
            </fieldset>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              {!isOnline && (
                <>
                  <Input id="venue_name" name="venue_name" maxLength={160} defaultValue={event?.venue_name ?? ""} label={f("venue")} />
                  <Input id="address" name="address" maxLength={300} optional defaultValue={event?.address ?? ""} label={f("address")} />
                  <Input id="city" name="city" maxLength={80} defaultValue={event?.city ?? ""} label={f("city")} />
                  <Select id="state" name="state" defaultValue={event?.state ?? ""} label={f("state")} placeholder={f("chooseState")} options={states} />
                </>
              )}
              <div className="sm:col-span-2">
                <Textarea id="joining_details" name="joining_details" rows={3} maxLength={2000} optional defaultValue={event?.joining_details ?? ""} label={f("joining")} helperText={f("joiningHelp")} />
              </div>
            </div>
          </Panel>

          <Panel title={f("categories")} description={f("categoriesHelp")}>
            <div className="flex flex-col divide-y divide-border-default">
              {rows.map(({ key, value }, index) => {
                const name = (field: string) => `c${key}_${field}`;
                return (
                  <fieldset key={key} className="grid gap-4 py-6 first:pt-0 sm:grid-cols-6">
                    <legend className="sr-only">{f("category", { number: index + 1 })}</legend>
                    <input type="hidden" name="category_key" value={key} />
                    <input type="hidden" name={name("id")} value={value?.id ?? ""} />
                    <div className="flex items-center justify-between sm:col-span-6">
                      <p aria-hidden className="text-sm font-semibold text-ink-900">{f("category", { number: index + 1 })}</p>
                      {rows.length > 1 && (
                        <button type="button" onClick={() => setRows(rows.filter((row) => row.key !== key))} aria-label={f("removeCategory", { number: index + 1 })} className="-mr-3 flex h-11 w-11 items-center justify-center rounded-xl text-ink-500 hover:bg-surface-muted hover:text-red-700">
                          <Trash2 aria-hidden className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    <div className="sm:col-span-3"><Input id={name("name")} name={name("name")} maxLength={120} defaultValue={value?.name} label={f("categoryName")} placeholder={f("categoryNamePlaceholder")} error={errors[name("name")]} /></div>
                    <div className="sm:col-span-3"><Input id={name("discipline")} name={name("discipline")} maxLength={120} optional defaultValue={value?.discipline ?? ""} label={f("discipline")} /></div>
                    <div className="sm:col-span-2">
                      <Select id={name("gender")} name={name("gender")} defaultValue={value?.gender ?? "open"} label={f("gender")} options={["open", "female", "male"].map((option) => ({ value: option, label: t(`eventsModule.common.gender.${option}`) }))} />
                    </div>
                    <div className="grid grid-cols-2 gap-4 sm:col-span-4">
                      <Input id={name("min_age")} name={name("min_age")} type="number" inputMode="numeric" min={3} max={100} optional defaultValue={value?.min_age ?? ""} label={f("minAge")} error={errors[name("min_age")]} />
                      <Input id={name("max_age")} name={name("max_age")} type="number" inputMode="numeric" min={3} max={100} optional defaultValue={value?.max_age ?? ""} label={f("maxAge")} error={errors[name("max_age")]} />
                    </div>
                    <div className="grid grid-cols-2 gap-4 sm:col-span-6">
                      <Input id={name("capacity")} name={name("capacity")} type="number" inputMode="numeric" min={1} optional defaultValue={value?.capacity ?? ""} label={f("capacity")} error={errors[name("capacity")]} />
                      <Input id={name("fee_inr")} name={name("fee_inr")} type="number" inputMode="numeric" min={0} optional defaultValue={value?.fee_inr || ""} label={f("fee")} error={errors[name("fee_inr")]} />
                    </div>
                  </fieldset>
                );
              })}
            </div>
            <button type="button" onClick={() => { setRows([...rows, { key: nextKey }]); setNextKey(nextKey + 1); }} className={buttonClass("secondary")}>
              <Plus aria-hidden className="h-4 w-4" />{f("addCategory")}
            </button>
          </Panel>

          <Panel title={f("registration")}>
            <fieldset className="flex flex-col">
              <legend className="mb-1.5 text-sm font-medium text-ink-800">{f("approval")}</legend>
              {(["auto", "manual"] as const).map((mode) => (
                <label key={mode} className="flex min-h-11 cursor-pointer items-start gap-2.5 py-2.5 text-sm">
                  <input type="radio" name="approval_mode" value={mode} defaultChecked={(event?.approval_mode ?? "auto") === mode} className={CHECK} />
                  {f(mode === "auto" ? "approvalAuto" : "approvalManual")}
                </label>
              ))}
            </fieldset>
            <label className="flex min-h-11 cursor-pointer items-start gap-2.5 py-2.5 text-sm">
              <input type="checkbox" name="waitlist_enabled" defaultChecked={event?.waitlist_enabled ?? true} className={CHECK} />
              {f("waitlist")}
            </label>
            <div className="mt-4 grid gap-5">
              <Select id="contact_user_id" name="contact_user_id" defaultValue={defaultContact} label={f("contact")} helperText={f("contactHelp")} options={contacts} />
              <Textarea id="eligibility" name="eligibility" rows={3} maxLength={2000} optional defaultValue={event?.eligibility ?? ""} label={f("eligibility")} helperText={f("eligibilityHelp")} />
              <Textarea id="rules" name="rules" rows={5} maxLength={8000} optional defaultValue={event?.rules ?? ""} label={f("rules")} />
              <Textarea id="terms" name="terms" rows={5} maxLength={8000} defaultValue={event?.terms ?? ""} label={f("terms")} helperText={f("termsHelp")} />
            </div>
          </Panel>

          <SubmitButton className="w-full sm:w-fit">{f(event && event.status === "published" ? "save" : "saveDraft")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
