"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { withSavedSport } from "@/lib/sports/catalog";
import { useSports } from "@/lib/sports/SportsProvider";
import type { Database } from "@/types/supabase";
import { saveRecordAction } from "../actions";
import { RECORD_KINDS, RECORD_LEVELS } from "../validation";
import { Choice } from "./Choice";

type SportingRecord = Database["public"]["Tables"]["sporting_records"]["Row"];

export function RecordForm({ record, canShow }: { record?: SportingRecord; canShow: boolean }) {
  const { options: sportOptions } = useSports();
  const { t } = useTranslation();
  const j = (key: string) => t(`profileModule.journey.${key}`);
  const [kind, setKind] = useState(record?.kind ?? "competition");
  const none = { value: "none", label: t("profileModule.notSet") };
  return (
    <ActionForm action={saveRecordAction} className="flex flex-col gap-5">
      {(errors) => (
        <>
          {record && <input type="hidden" name="id" value={record.id} />}
          <div className="grid gap-5 sm:grid-cols-2">
            <Select id="kind" name="kind" label={j("kind")} value={kind} onChange={(event) => setKind(event.target.value)} error={errors.kind}
              options={RECORD_KINDS.map((value) => ({ value, label: j(`kinds.${value}`) }))} />
            <Input id="startedOn" name="startedOn" type="date" required defaultValue={record?.started_on} label={j("startedOn")} helperText={j("startedOnHint")} error={errors.startedOn} />
          </div>
          <Input id="title" name="title" required maxLength={160} defaultValue={record?.title} label={j("entryTitle")} helperText={kind === "selection" ? j("titleHint") : undefined} error={errors.title} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Input id="organisation" name="organisation" maxLength={160} optional defaultValue={record?.organisation ?? ""} label={j("organisation")} />
            <Input id="location" name="location" maxLength={160} optional defaultValue={record?.location ?? ""} label={j("location")} />
            <Select id="sport" name="sport" optional defaultValue={record?.sport ?? "none"} label={j("sport")} options={[none, ...withSavedSport(sportOptions, record?.sport)]} />
            {kind !== "injury" && (
              <Select id="level" name="level" optional defaultValue={record?.level ?? "none"} label={j("level")}
                options={[none, ...RECORD_LEVELS.map((value) => ({ value, label: t(`profileModule.levels.${value}`) }))]} />
            )}
            {kind === "competition" && <Input id="result" name="result" maxLength={160} optional defaultValue={record?.result ?? ""} label={j("result")} helperText={j("resultHint")} />}
            <Input id="endedOn" name="endedOn" type="date" optional defaultValue={record?.ended_on ?? ""} label={j("endedOn")} error={errors.endedOn} />
          </div>
          <Textarea id="details" name="details" maxLength={2000} optional defaultValue={record?.details ?? ""} label={j("details")} error={errors.details} />
          {kind === "injury"
            ? <p className="text-sm text-ink-500">{j("showInjury")}</p>
            : canShow && <Choice type="checkbox" name="visibility" value="profile" defaultChecked={record?.visibility === "profile"} label={j("show")} hint={j("showHint")} className="-mx-3" />}
          <SubmitButton className="w-full sm:w-fit">{j("saveEntry")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
