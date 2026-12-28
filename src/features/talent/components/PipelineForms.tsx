"use client";

import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import type { ButtonVariant } from "@/components/workspace/button-class";
import { addNoteAction, addToPipelineAction, assignAssessmentAction, cancelInvitationAction, inviteAction, moveEntryAction } from "../actions";
import type { Stage } from "../constants";
import { availableMoves, availableOutcomes } from "../pipeline";
import { useTalentStrings } from "../use-talent-strings";

export function AddToPipeline({ athleteId, purpose, orgId, orgSlug }: { athleteId: string; purpose: string; orgId?: string; orgSlug?: string }) {
  const { m } = useTalentStrings();
  return (
    <Dialog trigger={m("pipeline.add")} triggerVariant="primary" title={m("pipeline.add")} description={m("pipeline.addHint")}>
      {(close) => (
        <ActionForm action={addToPipelineAction} onSuccess={close} className="flex flex-col gap-5">
          <input type="hidden" name="athleteId" value={athleteId} />
          <input type="hidden" name="purpose" value={purpose} />
          <input type="hidden" name="orgId" value={orgId ?? ""} />
          <input type="hidden" name="orgSlug" value={orgSlug ?? ""} />
          <Textarea id="add-note" name="note" optional rows={3} maxLength={2000} label={m("pipeline.firstNote")} />
          <SubmitButton>{m("pipeline.add")}</SubmitButton>
        </ActionForm>
      )}
    </Dialog>
  );
}

interface MoveProps { entryId: string; name: string; stage: Stage; hasSubmittedAssessment: boolean; openInvitation: "pending" | "accepted" | null; compact?: boolean }

// Moving is a labelled choice rather than a drag, so it works the same
// with a mouse, a thumb, a keyboard or a screen reader.
export function MoveEntry({ entryId, name, compact, ...context }: MoveProps) {
  const { m } = useTalentStrings();
  const moves = availableMoves(context);
  if (!moves.length) return null;
  const options = moves.flatMap((stage) => stage === "outcome"
    ? availableOutcomes(context.openInvitation).map((outcome) => ({ value: `outcome:${outcome}`, label: m("pipeline.closeAs", { outcome: m(`outcomes.${outcome}`) }) }))
    : [{ value: stage as string, label: m(`stages.${stage}`) }]);
  return (
    <Dialog trigger={<>{m("pipeline.move")}{compact && <span className="sr-only"> {name}</span>}</>} triggerVariant={compact ? "quiet" : "secondary"} triggerClassName={compact ? "-ml-3 px-3" : undefined}
      title={m("pipeline.moveTitle", { name })} description={m(context.openInvitation ? "pipeline.moveInvitedHint" : "pipeline.moveHint")}>
      {(close) => (
        <ActionForm action={moveEntryAction} onSuccess={close} className="flex flex-col gap-5">
          {(errors) => (
            <>
              <input type="hidden" name="entryId" value={entryId} />
              <Select id={`stage-${entryId}`} name="stage" required defaultValue="" label={m("pipeline.newStage")} placeholder={m("pipeline.chooseStage")} options={options} error={errors.stage} />
              <Textarea id={`move-note-${entryId}`} name="note" optional rows={3} maxLength={2000} label={m("pipeline.reason")} helperText={m("pipeline.notePrivate")} />
              <SubmitButton>{m("pipeline.moveSubmit")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}

export function NoteForm({ entryId }: { entryId: string }) {
  const { m } = useTalentStrings();
  return (
    <ActionForm action={addNoteAction} resetOnSuccess className="flex flex-col items-start gap-3 [&>div]:w-full">
      <input type="hidden" name="entryId" value={entryId} />
      <Textarea id="entry-note" name="note" required minLength={2} maxLength={2000} rows={3} label={m("pipeline.note")} helperText={m("pipeline.notePrivate")} />
      <SubmitButton variant="secondary">{m("pipeline.addNote")}</SubmitButton>
    </ActionForm>
  );
}

export function InviteDialog({ entryId, isJunior, today, variant = "primary" }: { entryId: string; isJunior: boolean; today: string; variant?: ButtonVariant }) {
  const { m } = useTalentStrings();
  return (
    <Dialog trigger={m("invite.open")} triggerVariant={variant} title={m("invite.title")} description={m(isJunior ? "invite.juniorHint" : "invite.hint")}>
      {(close) => (
        <ActionForm action={inviteAction} onSuccess={close} className="flex flex-col gap-5">
          {(errors) => (
            <>
              <input type="hidden" name="entryId" value={entryId} />
              <Textarea id="invite-message" name="message" required minLength={10} maxLength={2000} label={m("invite.message")} helperText={m("invite.messageHint")} error={errors.message} />
              <Input id="invite-trial" name="trialAt" type="datetime-local" optional min={`${today}T00:00`} label={m("invite.trialAt")} error={errors.trialAt} />
              <Input id="invite-location" name="location" optional maxLength={200} label={m("invite.location")} error={errors.location} />
              <Input id="invite-respond" name="respondBy" type="date" required min={today} label={m("invite.respondBy")} error={errors.respondBy} />
              <SubmitButton>{m("invite.send")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}

export function CancelInvitation({ invitationId }: { invitationId: string }) {
  const { m } = useTalentStrings();
  return (
    <Dialog trigger={m("invite.cancel")} triggerVariant="danger" title={m("invite.cancelTitle")} description={m("invite.cancelHint")}>
      {(close) => (
        <ActionForm action={cancelInvitationAction} onSuccess={close} className="flex flex-col gap-5">
          <input type="hidden" name="invitationId" value={invitationId} />
          <Textarea id="cancel-reason" name="reason" required minLength={5} maxLength={1000} rows={3} label={m("invite.cancelReason")} />
          <SubmitButton variant="danger">{m("invite.cancel")}</SubmitButton>
        </ActionForm>
      )}
    </Dialog>
  );
}

interface AssignProps { entryId: string; rubrics: { value: string; label: string }[]; assessors: { value: string; label: string }[]; today: string }

export function AssignAssessment({ entryId, rubrics, assessors, today }: AssignProps) {
  const { m } = useTalentStrings();
  return (
    <Dialog trigger={m("assess.assign")} title={m("assess.assignTitle")} description={m("assess.assignHint")}>
      {(close) => (
        <ActionForm action={assignAssessmentAction} onSuccess={close} className="flex flex-col gap-5">
          {(errors) => (
            <>
              <input type="hidden" name="entryId" value={entryId} />
              <Select id="assign-rubric" name="rubricId" required defaultValue={rubrics.length === 1 ? rubrics[0].value : ""} label={m("assess.rubric")} placeholder={m("assess.chooseRubric")} options={rubrics} error={errors.rubricId} />
              {assessors.length > 0 && <Select id="assign-assessor" name="assessorId" defaultValue="" label={m("assess.assessor")} placeholder={m("assess.chooseAssessor")} options={assessors} />}
              <Input id="assign-sportfo" name="sportfoId" optional={assessors.length > 0} autoCapitalize="characters" placeholder="SF000000" label={m(assessors.length ? "assess.orSportfoId" : "assess.sportfoId")} helperText={m("assess.sportfoIdHint")} error={errors.sportfoId} />
              <Input id="assign-due" name="dueOn" type="date" optional min={today} label={m("assess.dueOn")} error={errors.dueOn} />
              <SubmitButton>{m("assess.assign")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}
