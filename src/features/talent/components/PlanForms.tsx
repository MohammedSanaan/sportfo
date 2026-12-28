"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import { buttonClass } from "@/components/workspace/button-class";
import { addMilestoneAction, createPlanAction, reviewPlanAction, setMilestoneAction, setPlanStatusAction } from "../actions";
import { useTalentStrings } from "../use-talent-strings";

export function PlanForm({ entryId, today }: { entryId: string; today: string }) {
  const { m } = useTalentStrings();
  const [rows, setRows] = useState([0]);
  return (
    <ActionForm action={createPlanAction} className="flex flex-col gap-6">
      {(errors) => (
        <>
          <input type="hidden" name="entryId" value={entryId} />
          <Input id="plan-title" name="title" required minLength={3} maxLength={160} label={m("plan.titleLabel")} placeholder={m("plan.titleExample")} error={errors.title} />
          <Textarea id="plan-summary" name="summary" optional maxLength={2000} rows={3} label={m("plan.summary")} helperText={m("plan.summaryHint")} />
          <div className="sm:max-w-64"><Input id="plan-review" name="reviewOn" type="date" required min={today} label={m("plan.reviewOn")} error={errors.reviewOn} /></div>
          <fieldset className="flex flex-col gap-4">
            <legend className="mb-3 text-base font-semibold text-ink-900">{m("plan.milestones")}</legend>
            {rows.map((row, index) => (
              <div key={row} className="grid gap-3 sm:grid-cols-[1fr_12rem]">
                <Input id={`m-${row}`} name="milestoneTitle" minLength={3} maxLength={200} label={m("plan.milestoneNumber", { number: index + 1 })} />
                <Input id={`m-${row}-due`} name="milestoneDue" type="date" optional min={today} label={m("plan.dueOn")} />
              </div>
            ))}
            {rows.length < 20 && <button type="button" onClick={() => setRows((now) => [...now, now.length])} className={buttonClass("quiet", "-ml-3 self-start px-3")}>{m("plan.anotherMilestone")}</button>}
          </fieldset>
          <SubmitButton className="self-start">{m("plan.propose")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function PlanStatusButtons({ planId, actions }: { planId: string; actions: { status: string; label: string; variant?: "primary" | "secondary" | "danger"; confirm?: string }[] }) {
  return (
    <div className="flex flex-wrap gap-2.5">
      {actions.map((action) => (
        <ActionForm key={action.status} action={setPlanStatusAction} confirm={action.confirm}>
          <input type="hidden" name="planId" value={planId} />
          <SubmitButton name="status" value={action.status} variant={action.variant ?? "secondary"}>{action.label}</SubmitButton>
        </ActionForm>
      ))}
    </div>
  );
}

export function MilestoneButtons({ milestoneId, title, actions }: { milestoneId: string; title: string; actions: string[] }) {
  const { m } = useTalentStrings();
  if (!actions.length) return null;
  return (
    <ActionForm action={setMilestoneAction} className="-ml-3 flex flex-wrap sm:-mr-3 sm:ml-0">
      <input type="hidden" name="milestoneId" value={milestoneId} />
      {actions.map((status) => (
        <SubmitButton key={status} name="status" value={status} variant="quiet" className="px-3">{m(`plan.moves.${status}`)}<span className="sr-only">: {title}</span></SubmitButton>
      ))}
    </ActionForm>
  );
}

export function AddMilestone({ planId, isCoach, today }: { planId: string; isCoach: boolean; today: string }) {
  const { m } = useTalentStrings();
  const label = m(isCoach ? "plan.addMilestone" : "plan.suggestMilestone");
  return (
    <Dialog trigger={label} title={label} description={isCoach ? undefined : m("plan.suggestHint")}>
      {(close) => (
        <ActionForm action={addMilestoneAction} onSuccess={close} resetOnSuccess className="flex flex-col gap-5">
          {(errors) => (
            <>
              <input type="hidden" name="planId" value={planId} />
              <Input id="milestone-title" name="title" required minLength={3} maxLength={200} label={m("plan.milestone")} error={errors.title} />
              <Textarea id="milestone-detail" name="detail" optional rows={3} maxLength={1000} label={m("plan.detail")} />
              <Input id="milestone-due" name="dueOn" type="date" optional min={today} label={m("plan.dueOn")} error={errors.dueOn} />
              <SubmitButton>{label}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}

export function ReviewPlan({ planId, today }: { planId: string; today: string }) {
  const { m } = useTalentStrings();
  return (
    <Dialog trigger={m("plan.review")} triggerVariant="primary" title={m("plan.review")} description={m("plan.reviewHint")}>
      {(close) => (
        <ActionForm action={reviewPlanAction} onSuccess={close} resetOnSuccess className="flex flex-col gap-5">
          {(errors) => (
            <>
              <input type="hidden" name="planId" value={planId} />
              <Textarea id="review-note" name="note" required minLength={5} maxLength={2000} label={m("plan.reviewNote")} error={errors.note} />
              <Input id="review-next" name="nextReviewOn" type="date" optional min={today} label={m("plan.nextReview")} error={errors.nextReviewOn} />
              <SubmitButton>{m("plan.saveReview")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}
