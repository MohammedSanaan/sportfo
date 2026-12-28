"use client";

import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import { useAnnouncedAction } from "@/features/opportunities/components/use-announced-action";
import { useTranslation } from "@/i18n/LocaleProvider";
import { isoToIndiaInput } from "@/lib/format-date";
import { addApplicationNoteAction, contactApplicantAction, decideApplicationAction } from "../actions";
import { nextDecisions, type Decision } from "../status";

const LABELS: Record<Decision, string> = { shortlisted: "shortlist", interview: "interview", accepted: "accept", rejected: "reject" };

interface DecisionPanelProps { id: string; status: string; interviewAt: string | null; interviewLocation: string | null }

export function DecisionPanel({ id, status, interviewAt, interviewLocation }: DecisionPanelProps) {
  const { t } = useTranslation();
  const decide = useAnnouncedAction(decideApplicationAction);
  const b = (key: string) => t(`jobsModule.board.${key}`);
  const noteRequired = status === "accepted";
  return (
    <div className="flex flex-col gap-2.5">
      {nextDecisions(status).map((decision) => {
        const isInterview = decision === "interview";
        const label = b(isInterview && status === "interview" ? "reschedule" : LABELS[decision]);
        return (
          <Dialog
            key={decision} trigger={label} triggerClassName="w-full"
            triggerVariant={decision === "rejected" ? "danger" : decision === "accepted" ? "primary" : "secondary"}
            title={isInterview ? b("interviewTitle") : b(`decisionTitle.${decision}`)}
            description={isInterview ? b("interviewDescription") : b(`decisionBody.${decision}`)}
          >
            {(close) => (
              <ActionForm action={decide} onSuccess={close} className="flex flex-col gap-4">
                {(errors) => (
                  <>
                    <input type="hidden" name="id" value={id} />
                    <input type="hidden" name="status" value={decision} />
                    {noteRequired && <input type="hidden" name="noteRequired" value="1" />}
                    {isInterview && (
                      <>
                        <Input id="interview-at" name="interviewAt" type="datetime-local" label={b("interviewAt")} helperText={b("interviewAtHint")} defaultValue={isoToIndiaInput(interviewAt)} error={errors.interviewAt} />
                        <Input id="interview-location" name="interviewLocation" label={b("interviewWhere")} optional maxLength={300} defaultValue={interviewLocation ?? ""} />
                      </>
                    )}
                    <Textarea id={`note-${decision}`} name="note" rows={4} label={b("note")} helperText={b("noteHint")} optional={!noteRequired} maxLength={2000} error={errors.note} />
                    <SubmitButton variant={decision === "rejected" ? "danger" : "primary"}>{label}</SubmitButton>
                  </>
                )}
              </ActionForm>
            )}
          </Dialog>
        );
      })}
    </div>
  );
}

export function ContactButton({ id, kind, postingId }: { id: string; kind: string; postingId: string }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={contactApplicantAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="postingId" value={postingId} />
      <SubmitButton variant="secondary" className="w-full">{t("jobsModule.board.message")}</SubmitButton>
    </ActionForm>
  );
}

export function NoteForm({ id }: { id: string }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={addApplicationNoteAction} resetOnSuccess className="flex flex-col gap-3">
      {(errors) => (
        <>
          <input type="hidden" name="id" value={id} />
          <Textarea id="note-body" name="body" rows={3} maxLength={2000} label={t("jobsModule.board.addNote")} error={errors.body} />
          <SubmitButton variant="secondary" className="w-fit">{t("jobsModule.board.addNote")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
