"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import { amendAssessmentAction, cancelAssessmentAction, declareConflictAction, requestCorrectionAction, resolveConflictAction, resolveCorrectionAction, saveAssessmentAction } from "../actions";
import type { Ratings, RubricCriterion } from "../rubric";
import { useTalentStrings } from "../use-talent-strings";
import { Choice, FieldGroup } from "./fields";

export function ConflictForm({ assessmentId }: { assessmentId: string }) {
  const { m } = useTalentStrings();
  const [answer, setAnswer] = useState("");
  return (
    <ActionForm action={declareConflictAction} className="flex flex-col gap-5">
      {(errors) => (
        <>
          <input type="hidden" name="assessmentId" value={assessmentId} />
          <FieldGroup legend={m("conflict.question")} hint={m("conflict.examples")}>
            {(["no", "yes"] as const).map((value) => <Choice key={value} type="radio" name="conflict" value={value} required checked={answer === value} onChange={() => setAnswer(value)} label={m(`conflict.${value}`)} />)}
          </FieldGroup>
          {answer === "yes" && <Textarea id="conflict-details" name="details" required minLength={10} maxLength={1000} rows={3} label={m("conflict.details")} helperText={m("conflict.detailsHint")} error={errors.details} />}
          <SubmitButton className="self-start">{m("conflict.submit")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function ResolveConflict({ assessmentId }: { assessmentId: string }) {
  const { m } = useTalentStrings();
  return (
    <ActionForm action={resolveConflictAction} className="mt-5 flex flex-col gap-5">
      {(errors) => (
        <>
          <input type="hidden" name="assessmentId" value={assessmentId} />
          <Textarea id="resolve-note" name="note" required minLength={5} maxLength={1000} rows={3} label={m("conflict.decisionNote")} error={errors.note} />
          <Input id="resolve-assessor" name="sportfoId" optional placeholder="SF000000" label={m("conflict.newAssessor")} helperText={m("conflict.newAssessorHint")} error={errors.sportfoId} />
          <div className="flex flex-wrap gap-2.5">
            <SubmitButton name="decision" value="acknowledge">{m("conflict.acknowledge")}</SubmitButton>
            <SubmitButton name="decision" value="reassign" variant="secondary">{m("conflict.reassign")}</SubmitButton>
          </div>
        </>
      )}
    </ActionForm>
  );
}

interface AssessmentFormProps {
  id: string; today: string; criteria: RubricCriterion[]; ratings: Ratings;
  values: { assessed_on: string | null; context: string | null; conditions: string | null; observations: string | null; evidence: string | null; limitations: string | null; recommendation: string | null };
}

export function AssessmentForm({ id, today, criteria, ratings, values }: AssessmentFormProps) {
  const { m } = useTalentStrings();
  const area = (name: "observations" | "evidence" | "limitations" | "recommendation", errors: Record<string, string>, optional = false) => (
    <Textarea id={`assess-${name}`} name={name} optional={optional} maxLength={name === "observations" ? 5000 : 2000} defaultValue={values[name] ?? ""} label={m(`assess.${name}`)} helperText={m(`assess.${name}Hint`)} error={errors[name]} />
  );
  return (
    <ActionForm action={saveAssessmentAction} className="flex flex-col gap-9">
      {(errors) => (
        <>
          <input type="hidden" name="assessmentId" value={id} />
          <div className="grid gap-5 sm:grid-cols-3">
            <Input id="assess-date" name="assessedOn" type="date" max={today} defaultValue={values.assessed_on ?? ""} label={m("assess.assessedOn")} error={errors.assessedOn} />
            <Input id="assess-context" name="context" maxLength={500} defaultValue={values.context ?? ""} label={m("assess.context")} placeholder={m("assess.contextExample")} error={errors.context} />
            <Input id="assess-conditions" name="conditions" maxLength={500} defaultValue={values.conditions ?? ""} label={m("assess.conditions")} placeholder={m("assess.conditionsExample")} error={errors.conditions} />
          </div>
          {criteria.map((criterion) => (
            <div key={criterion.key} className="flex flex-col gap-3">
              <FieldGroup legend={criterion.name} hint={criterion.description || undefined}>
                {criterion.levels.map((level, index) => (
                  <Choice key={index} type="radio" name={`level_${criterion.key}`} value={index + 1} defaultChecked={ratings[criterion.key]?.level === index + 1} label={level.label} hint={level.description} />
                ))}
                <Choice type="radio" name={`level_${criterion.key}`} value="0" defaultChecked={!ratings[criterion.key]?.level} label={m("assess.notObserved")} />
              </FieldGroup>
              <Input id={`note-${criterion.key}`} name={`note_${criterion.key}`} optional maxLength={1000} defaultValue={ratings[criterion.key]?.note ?? ""} label={m("assess.criterionNote", { name: criterion.name })} />
            </div>
          ))}
          <div className="flex flex-col gap-5">
            {area("observations", errors)}
            {area("evidence", errors)}
            {area("limitations", errors)}
            {area("recommendation", errors, true)}
          </div>
          <div>
            <p className="mb-4 max-w-2xl text-sm leading-relaxed text-ink-500">{m("assess.finalHint")}</p>
            <div className="flex flex-wrap gap-2.5">
              <SubmitButton name="intent" value="submit">{m("assess.submit")}</SubmitButton>
              <SubmitButton name="intent" value="draft" variant="secondary">{m("assess.saveDraft")}</SubmitButton>
            </div>
          </div>
        </>
      )}
    </ActionForm>
  );
}

export function CancelAssessment({ assessmentId }: { assessmentId: string }) {
  const { m } = useTalentStrings();
  return (
    <ActionForm action={cancelAssessmentAction} confirm={m("assess.cancelConfirm")}>
      <input type="hidden" name="assessmentId" value={assessmentId} />
      <SubmitButton variant="danger">{m("assess.cancel")}</SubmitButton>
    </ActionForm>
  );
}

export function CorrectionDialog({ assessmentId, mode }: { assessmentId: string; mode: "request" | "amend" }) {
  const { m } = useTalentStrings();
  return (
    <Dialog trigger={m(`correction.${mode}`)} title={m(`correction.${mode}Title`)} description={m(`correction.${mode}Hint`)}>
      {(close) => (
        <ActionForm action={mode === "request" ? requestCorrectionAction : amendAssessmentAction} onSuccess={close} className="flex flex-col gap-5">
          {(errors) => (
            <>
              <input type="hidden" name="assessmentId" value={assessmentId} />
              <Textarea id="correction-reason" name="reason" required minLength={mode === "request" ? 10 : 5} maxLength={1000} label={m("correction.reason")} error={errors.reason} />
              <SubmitButton>{m(`correction.${mode}Submit`)}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}

export function ResolveCorrection({ requestId }: { requestId: string }) {
  const { m } = useTalentStrings();
  return (
    <ActionForm action={resolveCorrectionAction} className="mt-5 flex flex-col gap-5">
      {(errors) => (
        <>
          <input type="hidden" name="requestId" value={requestId} />
          <Textarea id="correction-response" name="response" required minLength={5} maxLength={2000} rows={3} label={m("correction.response")} helperText={m("correction.responseHint")} error={errors.response} />
          <div className="flex flex-wrap gap-2.5">
            <SubmitButton name="decision" value="accept">{m("correction.accept")}</SubmitButton>
            <SubmitButton name="decision" value="reject" variant="secondary">{m("correction.reject")}</SubmitButton>
          </div>
        </>
      )}
    </ActionForm>
  );
}
