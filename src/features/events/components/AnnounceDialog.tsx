"use client";

import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import { useTranslation } from "@/i18n/LocaleProvider";
import type { SelectOption } from "@/types/athlete";
import { announceAction } from "../actions";

export function AnnounceDialog({ eventId, categories }: { eventId: string; categories: SelectOption[] }) {
  const { t } = useTranslation();
  const r = (key: string) => t(`eventsModule.registrants.${key}`);
  return (
    <Dialog trigger={r("announce")} title={r("announceTitle")} description={r("announceDescription")}>
      {(close) => (
        <ActionForm action={announceAction} onSuccess={close} resetOnSuccess className="flex flex-col gap-5">
          <input type="hidden" name="eventId" value={eventId} />
          <Select id="audience" name="audience" defaultValue="confirmed" label={r("announceTo")} options={[{ value: "confirmed", label: r("announceConfirmed") }, { value: "all", label: r("announceAll") }]} />
          {categories.length > 1 && (
            <Select id="announce-category" name="category" defaultValue="all" label={r("announceCategory")} options={[{ value: "all", label: r("allCategories") }, ...categories]} />
          )}
          <Input id="announce-title" name="title" required minLength={3} maxLength={120} label={r("subject")} />
          <Textarea id="announce-body" name="body" required minLength={3} maxLength={2000} rows={5} label={r("message")} />
          <SubmitButton>{r("send")}</SubmitButton>
        </ActionForm>
      )}
    </Dialog>
  );
}
