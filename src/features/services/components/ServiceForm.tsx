"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Panel } from "@/components/workspace/Panel";
import { useTranslation } from "@/i18n/LocaleProvider";
import { INDIA_STATES_AND_UTS } from "@/lib/locations/india-states";
import { useSports } from "@/lib/sports/SportsProvider";
import type { Tables } from "@/types/supabase";
import { saveServiceAction } from "../actions";
import { AGE_GROUPS, DURATIONS, MODES, PRICE_UNITS, SERVICE_CATEGORIES, toOptions } from "../options";
import type { AvailabilityRange } from "../validation";
import { AvailabilityEditor } from "./AvailabilityEditor";
import { CheckGroup, TagPicker } from "./Fields";

interface ServiceFormProps { listing?: Tables<"service_listings">; availability?: AvailabilityRange[] }

export function ServiceForm({ listing, availability = [] }: ServiceFormProps) {
  const { options: sportOptions } = useSports();
  const { t } = useTranslation();
  const [mode, setMode] = useState(listing?.mode ?? "");
  const choose = t("servicesModule.form.choose");
  const isLive = listing?.status === "published" || listing?.status === "paused";
  return (
    <ActionForm action={saveServiceAction} className="flex flex-col gap-6">
      {(errors) => (
        <>
          {listing && <input type="hidden" name="id" value={listing.id} />}
          <Panel title={t("servicesModule.form.about")} description={t("servicesModule.form.aboutHelp")}>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2"><Input id="title" name="title" maxLength={120} label={t("servicesModule.form.title")} helperText={t("servicesModule.form.titleHelp")} defaultValue={listing?.title} error={errors.title} /></div>
              <Select id="category" name="category" label={t("servicesModule.form.category")} placeholder={choose} defaultValue={listing?.category ?? ""} options={toOptions(t, "servicesModule.categories", SERVICE_CATEGORIES)} error={errors.category} />
              <TagPicker name="sports" label={t("servicesModule.form.sports")} placeholder={t("servicesModule.form.sportsAdd")} helperText={t("servicesModule.form.sportsHelp")} options={sportOptions} defaultValues={listing?.sports} />
              <div className="sm:col-span-2"><Textarea id="description" name="description" rows={5} maxLength={5000} label={t("servicesModule.form.description")} helperText={t("servicesModule.form.descriptionHelp")} defaultValue={listing?.description} error={errors.description} /></div>
              <div className="sm:col-span-2"><Textarea id="scope" name="scope" rows={3} maxLength={2000} label={t("servicesModule.form.scope")} helperText={t("servicesModule.form.scopeHelp")} defaultValue={listing?.scope} error={errors.scope} /></div>
              <div className="sm:col-span-2"><CheckGroup name="ageGroups" legend={t("servicesModule.form.ageGroups")} options={toOptions(t, "servicesModule.ageGroups", AGE_GROUPS)} defaultValues={listing?.age_groups ?? ["18_plus"]} helperText={t("servicesModule.form.ageGroupsHelp")} error={errors.ageGroups} /></div>
            </div>
          </Panel>

          <Panel title={t("servicesModule.form.whereWhen")}>
            <div className="grid gap-5 sm:grid-cols-3">
              <Select id="mode" name="mode" label={t("servicesModule.form.mode")} placeholder={choose} value={mode} onChange={(event) => setMode(event.target.value)} options={toOptions(t, "servicesModule.modes", MODES)} error={errors.mode} />
              {mode !== "online" && (
                <>
                  <Select id="state" name="state" label={t("servicesModule.form.state")} placeholder={choose} defaultValue={listing?.state ?? ""} options={INDIA_STATES_AND_UTS} error={errors.state} />
                  <Input id="city" name="city" maxLength={100} label={t("servicesModule.form.city")} defaultValue={listing?.city ?? ""} error={errors.city} />
                </>
              )}
              <div className="sm:col-span-3"><AvailabilityEditor defaultRanges={availability} error={errors.availability} /></div>
            </div>
          </Panel>

          <Panel title={t("servicesModule.form.priceTerms")} description={t("servicesModule.form.priceTermsHelp")}>
            <div className="grid gap-5 sm:grid-cols-3">
              <Input id="price" name="price" inputMode="numeric" label={t("servicesModule.form.price")} helperText={t("servicesModule.form.priceHelp")} defaultValue={listing?.price_inr} error={errors.price} />
              <Select id="priceUnit" name="priceUnit" label={t("servicesModule.form.priceUnit")} placeholder={choose} defaultValue={listing?.price_unit ?? "session"} options={toOptions(t, "servicesModule.priceUnits", PRICE_UNITS)} error={errors.priceUnit} />
              <Select id="duration" name="duration" label={t("servicesModule.form.duration")} placeholder={choose} defaultValue={listing?.duration_minutes ?? 60} options={DURATIONS.map((value) => ({ value: String(value), label: t("servicesModule.minutes", { count: value }) }))} error={errors.duration} />
              <div className="sm:col-span-3"><Textarea id="cancellationTerms" name="cancellationTerms" rows={3} maxLength={2000} label={t("servicesModule.form.cancellation")} helperText={t("servicesModule.form.cancellationHelp")} defaultValue={listing?.cancellation_terms} error={errors.cancellationTerms} /></div>
              <div className="sm:col-span-3"><Textarea id="refundTerms" name="refundTerms" rows={3} maxLength={2000} label={t("servicesModule.form.refund")} helperText={t("servicesModule.form.refundHelp")} defaultValue={listing?.refund_terms} error={errors.refundTerms} /></div>
            </div>
          </Panel>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {isLive ? (
              <SubmitButton name="intent" value="save">{t("workspace.save")}</SubmitButton>
            ) : (
              <>
                <SubmitButton name="intent" value="submit">{t("servicesModule.form.submit")}</SubmitButton>
                <SubmitButton name="intent" value="save" variant="secondary">{t("servicesModule.form.saveDraft")}</SubmitButton>
              </>
            )}
            <p className="text-sm text-ink-500">{t(isLive ? "servicesModule.form.liveNote" : "servicesModule.form.reviewNote")}</p>
          </div>
        </>
      )}
    </ActionForm>
  );
}
