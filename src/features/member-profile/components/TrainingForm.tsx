"use client";

import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import type { Database } from "@/types/supabase";
import { saveTrainingAction } from "../actions";
import { DAYS, FORMATS, TIMES } from "../validation";
import { Choice, ChoiceGroup } from "./Choice";

export function TrainingForm({ preferences }: { preferences: Database["public"]["Tables"]["training_preferences"]["Row"] | null }) {
  const { t } = useTranslation();
  const g = (key: string) => t(`profileModule.goals.${key}`);
  const none = { value: "none", label: t("profileModule.notSet") };
  return (
    <ActionForm action={saveTrainingAction} className="flex flex-col gap-6">
      {(errors) => (
        <>
          <ChoiceGroup legend={g("days")} className="-mx-3 grid grid-cols-2 sm:grid-cols-4">
            {DAYS.map((day) => <Choice key={day} type="checkbox" name="days" value={day} defaultChecked={preferences?.days.includes(day)} label={g(`dayNames.${day}`)} />)}
          </ChoiceGroup>
          <div className="grid gap-5 sm:grid-cols-3">
            <Select id="time" name="time" optional defaultValue={preferences?.time_of_day ?? "none"} label={g("time")} options={[none, ...TIMES.map((value) => ({ value, label: g(`times.${value}`) }))]} />
            <Select id="format" name="format" optional defaultValue={preferences?.format ?? "none"} label={g("format")} options={[none, ...FORMATS.map((value) => ({ value, label: g(`formats.${value}`) }))]} />
            <Input id="travel" name="travel" inputMode="numeric" optional defaultValue={preferences?.max_travel_km ?? ""} label={g("travel")} error={errors.travel} />
          </div>
          <Textarea id="equipment" name="equipment" rows={3} maxLength={1000} optional defaultValue={preferences?.equipment_owned ?? ""} label={g("equipment")} error={errors.equipment} />
          <Textarea id="requirements" name="requirements" rows={3} maxLength={1000} optional defaultValue={preferences?.requirements ?? ""} label={g("requirements")} helperText={g("requirementsHint")} error={errors.requirements} />
          <SubmitButton className="w-full sm:w-fit">{g("saveTraining")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
