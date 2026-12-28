"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { ACHIEVEMENT_TYPES, CERTIFICATE_LEVELS, ISSUING_ORGANIZATIONS, MEDAL_TYPES } from "@/lib/athlete-options";
import { translateOptions } from "@/lib/i18n-options";
import type { Database } from "@/types/supabase";
import { saveAchievementAction } from "../actions";

type Achievement = Database["public"]["Tables"]["athlete_achievements"]["Row"];

export function AchievementForm({ achievement }: { achievement?: Achievement }) {
  const { t } = useTranslation();
  const j = (key: string) => t(`profileModule.journey.${key}`);
  const [type, setType] = useState(achievement?.achievement_type ?? "");
  const [issuer, setIssuer] = useState(achievement?.issuing_organization ?? "none");
  const none = { value: "none", label: t("profileModule.notSet") };
  return (
    <ActionForm action={saveAchievementAction} className="flex flex-col gap-5">
      {(errors) => (
        <>
          {achievement && <input type="hidden" name="id" value={achievement.id} />}
          <Input id="title" name="title" required maxLength={160} defaultValue={achievement?.title ?? ""} label={j("entryTitle")} error={errors.title} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Select id="type" name="type" required value={type} onChange={(event) => setType(event.target.value)} label={j("achievementType")} error={errors.type}
              options={translateOptions(t, "options.achievementType", ACHIEVEMENT_TYPES)} />
            {type === "medal" && (
              <Select id="medal" name="medal" optional defaultValue={achievement?.medal_type ?? "none"} label={j("medal")} options={[none, ...translateOptions(t, "options.medalType", MEDAL_TYPES)]} />
            )}
            {type === "other" && <Input id="typeOther" name="typeOther" maxLength={160} optional defaultValue={achievement?.achievement_type_other ?? ""} label={j("achievementTypeOther")} />}
            <Input id="date" name="date" type="date" optional defaultValue={achievement?.achievement_date ?? ""} label={j("startedOn")} error={errors.date} />
            <Select id="level" name="level" optional defaultValue={achievement?.certificate_level ?? "none"} label={j("certificateLevel")}
              options={[none, ...translateOptions(t, "options.certificateLevel", CERTIFICATE_LEVELS)]} />
            <Select id="issuer" name="issuer" optional value={issuer} onChange={(event) => setIssuer(event.target.value)} label={j("issuer")}
              options={[none, ...translateOptions(t, "options.issuingOrganization", ISSUING_ORGANIZATIONS)]} />
            {issuer === "other" && <Input id="issuerOther" name="issuerOther" maxLength={160} optional defaultValue={achievement?.issuing_organization_other ?? ""} label={j("issuerOther")} />}
          </div>
          <Textarea id="description" name="description" maxLength={2000} optional defaultValue={achievement?.description ?? ""} label={j("details")} error={errors.description} />
          <p className="text-sm text-ink-500">{j("achievementNote")}</p>
          <SubmitButton className="w-full sm:w-fit">{j("saveAchievement")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
