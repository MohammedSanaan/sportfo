"use client";

import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { SportsField } from "@/features/directory/components/SportsField";
import { INDIA_STATES_AND_UTS } from "@/lib/locations/india-states";
import { useModuleText } from "./use-module-text";

type Errors = Record<string, string>;

export interface ProfileValues {
  name?: string | null; tagline?: string | null; description?: string | null; sports?: string[];
  city?: string | null; state?: string | null; website?: string | null;
}

export interface RepresentativeValues {
  representative_name?: string | null; representative_role?: string | null; contact_email?: string | null; contact_phone?: string | null;
  registration_number?: string | null; address?: string | null;
}

// Used by both the registration wizard and the settings page, so the two
// can't ask for different things.
export function ProfileFields({ values = {}, errors }: { values?: ProfileValues; errors: Errors }) {
  const t = useModuleText();
  return (
    <>
      <Input id="org-name" name="name" label={t("fields.name")} helperText={t("fields.nameHint")} defaultValue={values.name ?? ""} maxLength={160} error={errors.name} />
      <Input id="org-tagline" name="tagline" label={t("fields.tagline")} helperText={t("fields.taglineHint")} optional defaultValue={values.tagline ?? ""} maxLength={200} error={errors.tagline} />
      <Textarea id="org-description" name="description" label={t("fields.description")} optional rows={5} defaultValue={values.description ?? ""} maxLength={5000} error={errors.description} />
      <SportsField label={t("fields.sports")} defaultValue={values.sports} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Input id="org-city" name="city" label={t("fields.city")} optional defaultValue={values.city ?? ""} maxLength={80} />
        <Select id="org-state" name="state" label={t("fields.state")} optional defaultValue={values.state ?? ""} placeholder={t("fields.chooseState")} options={INDIA_STATES_AND_UTS} />
      </div>
      <Input id="org-website" name="website" type="text" inputMode="url" label={t("fields.website")} optional placeholder="example.org" defaultValue={values.website ?? ""} error={errors.website} />
    </>
  );
}

export function RepresentativeFields({ values = {}, errors }: { values?: RepresentativeValues; errors: Errors }) {
  const t = useModuleText();
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2">
        <Input id="org-rep-name" name="representativeName" autoComplete="name" label={t("fields.representativeName")} defaultValue={values.representative_name ?? ""} maxLength={160} error={errors.representativeName} />
        <Input id="org-rep-role" name="representativeRole" label={t("fields.representativeRole")} optional defaultValue={values.representative_role ?? ""} maxLength={120} />
        <Input id="org-email" name="contactEmail" type="email" autoComplete="email" label={t("fields.contactEmail")} defaultValue={values.contact_email ?? ""} maxLength={200} error={errors.contactEmail} />
        <Input id="org-phone" name="contactPhone" type="tel" autoComplete="tel" label={t("fields.contactPhone")} optional defaultValue={values.contact_phone ?? ""} maxLength={20} error={errors.contactPhone} />
      </div>
      <Input id="org-registration" name="registrationNumber" label={t("fields.registrationNumber")} helperText={t("fields.registrationHint")} optional defaultValue={values.registration_number ?? ""} maxLength={80} />
      <Textarea id="org-address" name="address" label={t("fields.address")} optional rows={3} defaultValue={values.address ?? ""} maxLength={500} />
    </>
  );
}
