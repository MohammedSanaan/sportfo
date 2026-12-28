"use client";

import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Panel } from "@/components/workspace/Panel";
import { CheckGroup, TagPicker } from "@/features/services/components/Fields";
import { toOptions } from "@/features/services/options";
import { useTranslation } from "@/i18n/LocaleProvider";
import { INDIA_STATES_AND_UTS } from "@/lib/locations/india-states";
import { useSports } from "@/lib/sports/SportsProvider";
import type { Tables } from "@/types/supabase";
import { saveProgrammeAction } from "../actions";
import { NEED_CATEGORIES } from "../options";

interface ProgrammeFormProps { orgId: string; orgSlug: string; today: string; programme?: Tables<"support_programmes"> }

export function ProgrammeForm({ orgId, orgSlug, today, programme }: ProgrammeFormProps) {
  const { options: sportOptions } = useSports();
  const { t } = useTranslation();
  const isLive = programme?.status === "published" || programme?.status === "closed";
  return (
    <ActionForm action={saveProgrammeAction} className="flex flex-col gap-6">
      {(errors) => (
        <>
          <input type="hidden" name="orgId" value={orgId} />
          <input type="hidden" name="orgSlug" value={orgSlug} />
          {programme && <input type="hidden" name="id" value={programme.id} />}
          <Panel title={t("supportModule.form.about")}>
            <div className="flex flex-col gap-5">
              <Input id="title" name="title" maxLength={140} label={t("supportModule.form.title")} defaultValue={programme?.title} error={errors.title} />
              <Textarea id="description" name="description" rows={5} maxLength={5000} label={t("supportModule.form.description")} defaultValue={programme?.description} error={errors.description} />
              <CheckGroup name="needCategories" legend={t("supportModule.form.needCategories")} options={toOptions(t, "supportModule.needs", NEED_CATEGORIES)} defaultValues={programme?.need_categories} error={errors.needCategories} />
            </div>
          </Panel>
          <Panel title={t("supportModule.form.who")} description={t("supportModule.form.whoHelp")}>
            <div className="grid items-start gap-5 sm:grid-cols-2">
              <TagPicker name="sports" label={t("supportModule.form.sports")} placeholder={t("supportModule.form.addSport")} helperText={t("supportModule.form.anySport")} options={sportOptions} defaultValues={programme?.sports} />
              <TagPicker name="states" label={t("supportModule.form.states")} placeholder={t("supportModule.form.addState")} helperText={t("supportModule.form.anyState")} options={INDIA_STATES_AND_UTS} defaultValues={programme?.states} />
              <Input id="minAge" name="minAge" optional inputMode="numeric" maxLength={3} label={t("supportModule.form.minAge")} defaultValue={programme?.min_age ?? ""} error={errors.minAge} />
              <Input id="maxAge" name="maxAge" optional inputMode="numeric" maxLength={3} label={t("supportModule.form.maxAge")} defaultValue={programme?.max_age ?? ""} error={errors.maxAge} />
              <div className="sm:col-span-2"><Textarea id="otherCriteria" name="otherCriteria" optional rows={3} maxLength={2000} label={t("supportModule.form.other")} helperText={t("supportModule.form.otherHelp")} defaultValue={programme?.other_criteria ?? ""} /></div>
            </div>
          </Panel>
          <Panel title={t("supportModule.form.money")}>
            <div className="grid items-start gap-5 sm:grid-cols-3">
              <Input id="budget" name="budget" inputMode="numeric" label={t("supportModule.form.budget")} defaultValue={programme?.budget_inr} error={errors.budget} />
              <Input id="cap" name="cap" inputMode="numeric" label={t("supportModule.form.cap")} defaultValue={programme?.per_person_cap_inr} error={errors.cap} />
              <Input id="deadline" name="deadline" type="date" min={today} label={t("supportModule.form.deadline")} defaultValue={programme?.deadline} error={errors.deadline} />
              <div className="sm:col-span-3"><Textarea id="terms" name="terms" rows={4} maxLength={5000} label={t("supportModule.form.terms")} helperText={t("supportModule.form.termsHelp")} defaultValue={programme?.terms} error={errors.terms} /></div>
            </div>
          </Panel>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {isLive ? <SubmitButton name="intent" value="save">{t("workspace.save")}</SubmitButton> : (
              <>
                <SubmitButton name="intent" value="submit">{t("supportModule.manage.submit")}</SubmitButton>
                <SubmitButton name="intent" value="save" variant="secondary">{t("supportModule.form.saveDraft")}</SubmitButton>
              </>
            )}
            <p className="text-sm text-ink-500">{t(isLive ? "supportModule.form.liveNote" : "supportModule.form.reviewNote")}</p>
          </div>
        </>
      )}
    </ActionForm>
  );
}
