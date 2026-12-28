"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import { withSavedSport } from "@/lib/sports/catalog";
import { useSports } from "@/lib/sports/SportsProvider";
import { addVideoAction, deleteVideoAction, respondInvitationAction, shareVideoAction } from "../actions";
import { useTalentStrings } from "../use-talent-strings";
import { Choice, FieldGroup } from "./fields";

export function RespondInvitation({ invitationId, canAccept }: { invitationId: string; canAccept: boolean }) {
  const { m } = useTalentStrings();
  return (
    <ActionForm action={respondInvitationAction} className="flex flex-col gap-5">
      <input type="hidden" name="invitationId" value={invitationId} />
      <Textarea id="respond-note" name="note" optional rows={3} maxLength={1000} label={m("invite.replyNote")} helperText={m("invite.replyNoteHint")} />
      <div className="flex flex-wrap gap-2.5">
        {canAccept && <SubmitButton name="decision" value="accept">{m("invite.accept")}</SubmitButton>}
        <SubmitButton name="decision" value="decline" variant="secondary">{m("invite.decline")}</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function AddVideo({ sport, today }: { sport: string | null; today: string }) {
  const { options: sportOptions } = useSports();
  const { m } = useTalentStrings();
  return (
    <Dialog trigger={m("video.add")} triggerVariant="primary" title={m("video.add")} description={m("video.addHint")}>
      {(close) => (
        <ActionForm action={addVideoAction} onSuccess={close} resetOnSuccess className="flex flex-col gap-5">
          {(errors) => (
            <>
              <Input id="video-title" name="title" required minLength={3} maxLength={160} label={m("video.title")} error={errors.title} />
              <Input id="video-url" name="url" type="url" inputMode="url" required maxLength={500} label={m("video.url")} helperText={m("video.urlHint")} error={errors.url} />
              <Select id="video-sport" name="sport" required defaultValue={sport ?? ""} label={m("rubric.sport")} placeholder={m("rubric.chooseSport")} options={withSavedSport(sportOptions, sport)} error={errors.sport} />
              <Input id="video-date" name="recordedOn" type="date" optional max={today} label={m("video.recordedOn")} error={errors.recordedOn} />
              <SubmitButton>{m("video.add")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}

export interface ShareTarget { value: string; label: string }

export function ShareVideo({ videoId, visibility, shared, targets }: { videoId: string; visibility: string; shared: string[]; targets: ShareTarget[] }) {
  const { t, m } = useTalentStrings();
  const [choice, setChoice] = useState(visibility);
  return (
    <ActionForm action={shareVideoAction} className="flex flex-col gap-5">
      <input type="hidden" name="videoId" value={videoId} />
      <FieldGroup legend={m("video.whoCanSee")}>
        {(["private", "selected", "scouts"] as const).map((value) => (
          <Choice key={value} type="radio" name="visibility" value={value} checked={choice === value} disabled={value === "selected" && !targets.length} onChange={() => setChoice(value)}
            label={m(`video.visibility.${value}`)} hint={m(value === "selected" && !targets.length ? "video.noTargets" : `video.visibilityHint.${value}`)} />
        ))}
      </FieldGroup>
      {choice === "selected" && (
        <FieldGroup legend={m("video.shareWith")}>
          {targets.map((target) => <Choice key={target.value} name="grantee" value={target.value} defaultChecked={shared.includes(target.value)} label={target.label} />)}
        </FieldGroup>
      )}
      <SubmitButton className="self-start">{t("workspace.save")}</SubmitButton>
    </ActionForm>
  );
}

export function DeleteVideo({ videoId }: { videoId: string }) {
  const { m } = useTalentStrings();
  return (
    <ActionForm action={deleteVideoAction} confirm={m("video.deleteConfirm")}>
      <input type="hidden" name="videoId" value={videoId} />
      <SubmitButton variant="danger">{m("video.delete")}</SubmitButton>
    </ActionForm>
  );
}
