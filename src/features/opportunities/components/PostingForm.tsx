"use client";

import { useState } from "react";
import { FieldShell } from "@/components/ui/FieldShell";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Panel } from "@/components/workspace/Panel";
import { useTranslation } from "@/i18n/LocaleProvider";
import { INDIA_STATES_AND_UTS } from "@/lib/locations/india-states";
import { withSavedSport } from "@/lib/sports/catalog";
import { useSports } from "@/lib/sports/SportsProvider";
import { savePostingAction } from "../actions";
import { DOCUMENT_CATEGORIES, EMPLOYMENT_TYPES, GENDERS, MODES, OPPORTUNITY_TYPES, SALARY_PERIODS, type PostingKind } from "../posting";
import type { Posting } from "../queries";
import { CheckboxField } from "./CheckboxField";

interface PostingFormProps { kind: PostingKind; orgId: string; orgSlug: string; canSubmit: boolean; today: string; posting?: Posting }

export function PostingForm({ kind, orgId, orgSlug, canSubmit, today, posting }: PostingFormProps) {
  const { options: sportOptions } = useSports();
  const { t } = useTranslation();
  const [mode, setMode] = useState(posting?.mode ?? "in_person");
  const [method, setMethod] = useState(posting?.method ?? "in_app");
  const isJob = kind === "job";
  const isLive = posting?.status === "published" || posting?.status === "paused";
  const f = (key: string) => t(`opportunitiesModule.form.${key}`);
  const j = (key: string) => t(isJob ? `jobsModule.form.${key}` : `opportunitiesModule.form.${key}`);

  return (
    <ActionForm action={savePostingAction} className="flex flex-col gap-6">
      {(errors) => (
        <>
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="orgId" value={orgId} />
          <input type="hidden" name="orgSlug" value={orgSlug} />
          {posting && <input type="hidden" name="id" value={posting.id} />}
          {isLive && <input type="hidden" name="live" value="1" />}
          {isLive && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">{f("liveNotice")}</p>}

          <Panel title={f("basics")} description={j("basicsHint")}>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Input id="title" name="title" label={f("titleField")} helperText={j("titleHint")} defaultValue={posting?.title} maxLength={140} error={errors.title} />
              </div>
              {isJob ? (
                <Select id="employment_type" name="employment_type" label={t("jobsModule.form.employment")} placeholder={t("jobsModule.form.chooseEmployment")} defaultValue={posting?.employment_type ?? ""} error={errors.employment_type}
                  options={EMPLOYMENT_TYPES.map((value) => ({ value, label: t(`jobsModule.employment.${value}`) }))} />
              ) : (
                <Select id="type" name="type" label={f("type")} defaultValue={posting?.type ?? "trial"} error={errors.type}
                  options={OPPORTUNITY_TYPES.map((value) => ({ value, label: t(`opportunitiesModule.types.${value}`) }))} />
              )}
              <Select id="sport" name="sport" label={f("sport")} defaultValue={posting?.sport ?? "any"} error={errors.sport}
                options={[{ value: "any", label: f("sportAny") }, ...withSavedSport(sportOptions, posting?.sport)]} />
              <div className="sm:col-span-2">
                <Textarea id="description" name="description" label={f("description")} helperText={j("descriptionHint")} rows={8} defaultValue={posting?.description ?? ""} maxLength={6000} error={errors.description} />
              </div>
            </div>
          </Panel>

          <Panel title={f("where")}>
            <div className="grid gap-5 sm:grid-cols-2">
              <Select id="mode" name="mode" label={j("mode")} value={mode} onChange={(event) => setMode(event.target.value)} error={errors.mode}
                options={MODES.map((value) => ({ value, label: t(`${isJob ? "jobsModule" : "opportunitiesModule"}.modes.${value}`) }))} />
              {mode !== "online" && (
                <>
                  <Input id="venue" name="venue" label={f("venue")} optional defaultValue={posting?.venue ?? ""} maxLength={200} error={errors.venue} />
                  <Input id="city" name="city" label={f("city")} defaultValue={posting?.city ?? ""} maxLength={120} error={errors.city} />
                  <Select id="state" name="state" label={f("state")} placeholder={f("chooseState")} defaultValue={posting?.state ?? ""} options={INDIA_STATES_AND_UTS} error={errors.state} />
                </>
              )}
              <Input id="deadline" name="deadline" type="date" min={today} label={f("deadline")} helperText={f("deadlineHint")} defaultValue={posting?.deadline ?? ""} error={errors.deadline} />
              <Input id="starts_on" name="starts_on" type="date" label={j("startsOn")} optional defaultValue={posting?.starts_on ?? ""} error={errors.starts_on} />
              {!isJob && <Input id="ends_on" name="ends_on" type="date" label={f("endsOn")} optional defaultValue={posting?.ends_on ?? ""} error={errors.ends_on} />}
            </div>
          </Panel>

          <Panel title={f("who")}>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Textarea id="requirements" name="requirements" label={j("requirements")} helperText={j("requirementsHint")} defaultValue={posting?.requirements ?? ""} maxLength={4000} error={errors.requirements} />
              </div>
              <Input id="min_age" name="min_age" inputMode="numeric" label={f("minAge")} optional helperText={isJob ? t("jobsModule.form.minAgeHint") : f("ageHint")} defaultValue={posting?.min_age ?? (isJob ? 18 : "")} error={errors.min_age} />
              <Input id="max_age" name="max_age" inputMode="numeric" label={f("maxAge")} optional defaultValue={posting?.max_age ?? ""} error={errors.max_age} />
              {isJob && <Input id="min_experience" name="min_experience" inputMode="numeric" label={t("jobsModule.form.experience")} optional defaultValue={posting?.min_experience ?? ""} error={errors.min_experience} />}
              {/* Jobs are open to everyone; only sport events split by gender. */}
              {!isJob && (
                <Select id="gender" name="gender" label={f("gender")} defaultValue={posting?.gender ?? "any"} error={errors.gender}
                  options={GENDERS.map((value) => ({ value, label: t(`opportunitiesModule.genders.${value}`) }))} />
              )}
              <Input id="openings" name="openings" inputMode="numeric" label={j("openings")} optional defaultValue={posting?.openings ?? ""} error={errors.openings} />
            </div>
          </Panel>

          <Panel title={j("money")}>
            <div className="grid gap-5 sm:grid-cols-2">
              {isJob ? (
                <>
                  <Input id="salary_min" name="salary_min" inputMode="numeric" label={t("jobsModule.form.salaryMin")} helperText={t("jobsModule.form.payHint")} optional defaultValue={posting?.salary_min ?? ""} error={errors.salary_min} />
                  <Input id="salary_max" name="salary_max" inputMode="numeric" label={t("jobsModule.form.salaryMax")} optional defaultValue={posting?.salary_max ?? ""} error={errors.salary_max} />
                  <Select id="salary_period" name="salary_period" label={t("jobsModule.form.salaryPeriod")} defaultValue={posting?.salary_period ?? "month"} error={errors.salary_period}
                    options={SALARY_PERIODS.map((value) => ({ value, label: t(`jobsModule.form.period.${value}`) }))} />
                </>
              ) : (
                <Input id="fee_amount" name="fee_amount" inputMode="numeric" label={f("fee")} helperText={f("feeHint")} defaultValue={posting?.fee_amount ?? 0} error={errors.fee_amount} />
              )}
              <div className="sm:col-span-2">
                <Textarea id="support_details" name="support_details" rows={3} label={j("support")} helperText={j("supportHint")} optional defaultValue={posting?.support_details ?? ""} maxLength={1000} error={errors.support_details} />
              </div>
            </div>
          </Panel>

          <Panel title={f("how")}>
            <fieldset>
              <legend className="sr-only">{f("how")}</legend>
              {(["in_app", "external"] as const).map((value) => (
                <label key={value} className="flex min-h-11 cursor-pointer items-start gap-3 py-2.5 text-sm">
                  <input type="radio" name="method" value={value} checked={method === value} onChange={() => setMethod(value)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
                  <span>
                    <span className="block font-medium text-ink-800">{f(value === "in_app" ? "inApp" : "external")}</span>
                    <span className="mt-0.5 block text-ink-500">{f(value === "in_app" ? "inAppHint" : "externalHint")}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="mt-4">
              {method === "external" ? (
                <Input id="external_url" name="external_url" type="url" label={f("externalUrl")} placeholder="https://" defaultValue={posting?.external_url ?? ""} maxLength={500} error={errors.external_url} />
              ) : (
                <FieldShell label={f("documents")} htmlFor="doc-identity" optional helperText={f("documentsHint")}>
                  <div className="grid gap-x-6 sm:grid-cols-2">
                    {DOCUMENT_CATEGORIES.map((value) => (
                      <CheckboxField key={value} id={`doc-${value}`} name="requested_documents" value={value} label={t(`opportunitiesModule.documentCategories.${value}`)} defaultChecked={posting?.requested_documents.includes(value)} />
                    ))}
                  </div>
                </FieldShell>
              )}
            </div>
          </Panel>

          <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
            {isLive ? (
              <SubmitButton name="intent" value="save">{f("save")}</SubmitButton>
            ) : (
              <>
                {/* Draft comes first in the DOM so pressing Enter in a field never submits for review. */}
                <SubmitButton name="intent" value="draft" variant={canSubmit ? "secondary" : "primary"}>{f("saveDraft")}</SubmitButton>
                {canSubmit && <SubmitButton name="intent" value="submit">{f("submit")}</SubmitButton>}
              </>
            )}
          </div>
        </>
      )}
    </ActionForm>
  );
}
