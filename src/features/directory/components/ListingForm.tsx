"use client";

import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import { useTranslation } from "@/i18n/LocaleProvider";
import { INDIA_STATES_AND_UTS } from "@/lib/locations/india-states";
import { saveListingAction, takeDownListingAction } from "../actions";
import { SportsField } from "./SportsField";

export interface ListingValues {
  registration_type: string; headline: string; about: string | null; sports: string[]; city: string | null; state: string | null; is_listed: boolean;
}

export function ListingForm({ roles, listing }: { roles: string[]; listing: ListingValues | null }) {
  const { t: translate } = useTranslation();
  const t = (key: string) => translate(`organisationsModule.${key}`);
  const current = listing && roles.includes(listing.registration_type) ? listing.registration_type : roles[0];
  return (
    <ActionForm action={saveListingAction} className="flex flex-col gap-5">
      {(errors) => (
        <>
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" name="listed" defaultChecked={listing?.is_listed ?? false} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
            <span><span className="font-medium text-ink-800">{t("listing.toggle")}</span><span className="mt-0.5 block leading-relaxed text-ink-500">{t("listing.toggleHint")}</span></span>
          </label>
          {roles.length > 1
            ? <Select id="listing-role" name="registrationType" label={t("listing.role")} defaultValue={current} options={roles.map((value) => ({ value, label: t(`people.kinds.${value}`) }))} />
            : <input type="hidden" name="registrationType" value={current} />}
          <Input id="listing-headline" name="headline" label={t("listing.headline")} helperText={t("listing.headlineHint")} maxLength={140} defaultValue={listing?.headline ?? ""} error={errors.headline} />
          <Textarea id="listing-about" name="about" label={t("listing.about")} optional rows={4} maxLength={2000} defaultValue={listing?.about ?? ""} />
          <SportsField label={t("fields.sports")} max={10} defaultValue={listing?.sports} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Input id="listing-city" name="city" label={t("fields.city")} optional maxLength={80} defaultValue={listing?.city ?? ""} />
            <Select id="listing-state" name="state" label={t("fields.state")} optional placeholder={t("fields.chooseState")} defaultValue={listing?.state ?? ""} options={INDIA_STATES_AND_UTS} />
          </div>
          <SubmitButton className="self-start">{t("settings.save")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function TakeDownListing({ slug }: { slug: string }) {
  const { t: translate } = useTranslation();
  const t = (key: string) => translate(`organisationsModule.${key}`);
  return (
    <Dialog trigger={t("listing.takeDown")} triggerVariant="danger" title={t("listing.takeDown")} description={t("listing.takeDownDescription")}>
      {(close) => (
        <ActionForm action={takeDownListingAction} onSuccess={close} className="flex flex-col gap-4">
          {(errors) => (
            <>
              <input type="hidden" name="slug" value={slug} />
              <Textarea id="takedown-reason" name="reason" label={t("listing.reason")} maxLength={500} error={errors.reason} />
              <SubmitButton variant="danger">{t("listing.takeDown")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}
