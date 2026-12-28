"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { deleteEntryAction, saveEntryAction } from "../actions";

export interface EntryValues {
  id?: string; title: string; sourceType: string; allDay: boolean;
  /** India-time datetime-local values. */
  starts: string; ends: string; location: string; notes: string;
}

export function EntryForm({ entry }: { entry: EntryValues }) {
  const { t } = useTranslation();
  const f = (key: string) => t(`calendarModule.form.${key}`);
  const [allDay, setAllDay] = useState(entry.allDay);
  const type = allDay ? "date" : "datetime-local";
  const initial = (value: string) => (allDay ? value.slice(0, 10) : value);
  return (
    <ActionForm action={saveEntryAction} className="flex flex-col gap-5">
      {(errors) => (
        <>
          {entry.id && <input type="hidden" name="entryId" value={entry.id} />}
          <Input id="title" name="title" maxLength={200} defaultValue={entry.title} label={f("title")} error={errors.title} />
          <Select id="source_type" name="source_type" defaultValue={entry.sourceType} label={f("kind")} options={["training", "personal"].map((value) => ({ value, label: t(`calendarModule.types.${value}`) }))} />
          <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3 text-sm font-medium text-ink-800">
            <input type="checkbox" name="all_day" checked={allDay} onChange={(event) => setAllDay(event.target.checked)} className="h-5 w-5 accent-brand-600" />
            {f("allDay")}
          </label>
          <div className="grid gap-5 sm:grid-cols-2">
            <Input key={`starts-${type}`} id="starts" name="starts" type={type} defaultValue={initial(entry.starts)} label={f(allDay ? "startDate" : "starts")} helperText={allDay ? undefined : f("timeHelp")} error={errors.starts} />
            <Input key={`ends-${type}`} id="ends" name="ends" type={type} optional defaultValue={initial(entry.ends)} label={f(allDay ? "endDate" : "ends")} error={errors.ends} />
          </div>
          <Input id="location" name="location" maxLength={200} optional defaultValue={entry.location} label={f("location")} />
          <Textarea id="notes" name="notes" rows={3} maxLength={2000} optional defaultValue={entry.notes} label={f("notes")} />
          <SubmitButton className="w-full sm:w-fit sm:min-w-32">{f("save")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function DeleteEntry({ entryId }: { entryId: string }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={deleteEntryAction} confirm={t("calendarModule.entry.deleteConfirm")}>
      <input type="hidden" name="entryId" value={entryId} />
      <SubmitButton variant="danger">{t("calendarModule.entry.delete")}</SubmitButton>
    </ActionForm>
  );
}
