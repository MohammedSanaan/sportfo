"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { saveDiscoveryAction } from "../actions";
import { AVAILABILITY } from "../constants";
import { useTalentStrings } from "../use-talent-strings";
import { Choice, FieldGroup } from "./fields";

export interface DiscoverySettings {
  is_discoverable: boolean; availability: string[]; available_from: string | null; note: string | null;
  show_results: boolean; show_assessments: boolean; show_videos: boolean;
}

export function DiscoveryForm({ userId, settings, canOpen, canShowVideos }: { userId: string; settings: DiscoverySettings; canOpen: boolean; canShowVideos: boolean }) {
  const { t, m } = useTalentStrings();
  const [open, setOpen] = useState(settings.is_discoverable);
  return (
    <ActionForm action={saveDiscoveryAction} className="flex flex-col gap-7">
      {(errors) => (
        <>
          <input type="hidden" name="userId" value={userId} />
          <Choice role="switch" name="discoverable" checked={open} disabled={!canOpen && !open} onChange={(event) => setOpen(event.target.checked)} label={m("me.discoverable")} hint={m("me.discoverableHint")} />
          {open && (
            <>
              <FieldGroup legend={m("me.availability")} className="sm:grid-cols-2">
                {AVAILABILITY.map((value) => <Choice key={value} name="availability" value={value} defaultChecked={settings.availability.includes(value)} label={m(`availability.${value}`)} />)}
              </FieldGroup>
              <div className="grid gap-5 sm:grid-cols-2">
                <Input id={`from-${userId}`} name="availableFrom" type="date" optional defaultValue={settings.available_from ?? ""} label={m("me.availableFrom")} error={errors.availableFrom} />
              </div>
              <Textarea id={`note-${userId}`} name="note" optional rows={3} maxLength={400} defaultValue={settings.note ?? ""} label={m("me.note")} helperText={m("me.noteHint")} />
              <FieldGroup legend={m("me.show")} hint={m("me.showHint")}>
                <Choice name="showResults" defaultChecked={settings.show_results} label={m("me.showResults")} hint={m("me.showResultsHint")} />
                <Choice name="showAssessments" defaultChecked={settings.show_assessments} label={m("me.showAssessments")} hint={m("me.showAssessmentsHint")} />
                <Choice name="showVideos" defaultChecked={settings.show_videos} disabled={!canShowVideos} label={m("me.showVideos")} hint={m(canShowVideos ? "me.showVideosHint" : "me.videosNeedConsent")} />
              </FieldGroup>
            </>
          )}
          <SubmitButton className="self-start">{t("workspace.save")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
