"use client";

import { startTransition, useActionState, type ReactNode } from "react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { buttonClass, type ButtonVariant } from "@/components/workspace/button-class";
import { Dialog } from "@/components/workspace/Dialog";
import { Panel } from "@/components/workspace/Panel";
import { CodeCard } from "@/features/guardian/components/CodeCard";
import { useTranslation } from "@/i18n/LocaleProvider";
import { INDIA_STATES_AND_UTS } from "@/lib/locations/india-states";
import { useSports } from "@/lib/sports/SportsProvider";
import { archiveCohortAction, createClaimCodeAction, removeMemberAction, rollbackImportAction, saveCohortAction, saveMemberAction, setCohortStaffAction } from "../actions";
import type { RosterMember } from "../queries";
import { GENDERS, RELATIONSHIPS } from "../roster";

const ROW_ACTIONS = { rollback: rollbackImportAction, removeMember: removeMemberAction, archiveCohort: archiveCohortAction, cohortStaff: setCohortStaffAction };

export function RowAction({ action, fields, confirm, variant = "secondary", children }: {
  action: keyof typeof ROW_ACTIONS; fields: Record<string, string>; confirm?: string; variant?: ButtonVariant; children: ReactNode;
}) {
  return (
    <ActionForm action={ROW_ACTIONS[action]} confirm={confirm}>
      {Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <SubmitButton variant={variant}>{children}</SubmitButton>
    </ActionForm>
  );
}

export function CohortDialog({ orgId, cohort }: { orgId: string; cohort?: { id: string; name: string; season: string | null } }) {
  const { t } = useTranslation();
  const title = t(cohort ? "institutionModule.cohorts.edit" : "institutionModule.cohorts.create");
  return (
    <Dialog trigger={title} triggerVariant={cohort ? "quiet" : "primary"} title={title}>
      {(close) => (
        <ActionForm action={saveCohortAction} onSuccess={close} resetOnSuccess className="flex flex-col gap-4">
          {(errors) => (
            <>
              <input type="hidden" name="orgId" value={orgId} />
              {cohort && <input type="hidden" name="id" value={cohort.id} />}
              <Input id={`cohort-name-${cohort?.id ?? "new"}`} name="name" maxLength={80} defaultValue={cohort?.name} label={t("institutionModule.cohorts.name")} error={errors.name} />
              <Input id={`cohort-season-${cohort?.id ?? "new"}`} name="season" maxLength={40} optional defaultValue={cohort?.season ?? ""} label={t("institutionModule.cohorts.season")} />
              <SubmitButton>{t("institutionModule.cohorts.save")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}

export function AssignStaffDialog({ cohortId, options }: { cohortId: string; options: Array<{ value: string; label: string }> }) {
  const { t } = useTranslation();
  return (
    <Dialog trigger={t("institutionModule.cohorts.assign")} title={t("institutionModule.cohorts.assign")} description={t("institutionModule.cohorts.assignDescription")}>
      {(close) => options.length === 0 ? <p className="text-sm text-ink-600">{t("institutionModule.cohorts.noneToAssign")}</p> : (
        <ActionForm action={setCohortStaffAction} onSuccess={close} className="flex flex-col gap-4">
          <input type="hidden" name="id" value={cohortId} />
          <input type="hidden" name="assigned" value="true" />
          <Select id={`staff-${cohortId}`} name="userId" required defaultValue="" label={t("institutionModule.cohorts.person")} options={options} />
          <SubmitButton>{t("institutionModule.cohorts.assign")}</SubmitButton>
        </ActionForm>
      )}
    </Dialog>
  );
}

/** A plain POST so the browser downloads the file the route returns. */
export function ClaimCodesDialog({ action, cohortName }: { action: string; cohortName: string }) {
  const { t } = useTranslation();
  return (
    <Dialog trigger={t("institutionModule.cohorts.codes")} triggerVariant="quiet" title={t("institutionModule.cohorts.codes")} description={t("institutionModule.cohorts.codesNote", { name: cohortName })}>
      {(close) => (
        <form action={action} method="post" onSubmit={() => setTimeout(close, 0)}>
          <button type="submit" className={buttonClass("primary", "w-full")}>{t("institutionModule.cohorts.codesAction")}</button>
        </form>
      )}
    </Dialog>
  );
}

export function ClaimLinkForm({ memberId }: { memberId: string }) {
  const { t } = useTranslation();
  const [result, submit, isPending] = useActionState(createClaimCodeAction, null);
  return (
    <form
      action={submit}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => submit(data));
      }}
      className="flex flex-col items-start gap-4"
    >
      <input type="hidden" name="id" value={memberId} />
      {result?.code && (
        <CodeCard key={result.code} label={t("institutionModule.member.claimLabel")} value={`${window.location.origin}/claim/${result.code}`} copyLabel={t("institutionModule.member.claimCopy")}
          copiedLabel={t("institutionModule.member.claimCopied")} note={t("institutionModule.member.claimNote")} />
      )}
      {result && !result.ok && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{result.message}</p>}
      <button type="submit" disabled={isPending} className={buttonClass(result?.code ? "secondary" : "primary")}>{t("institutionModule.member.claimCreate")}</button>
    </form>
  );
}

export function MemberForm({ orgSlug, cohorts, member, defaultCohort }: { orgSlug: string; cohorts: Array<{ value: string; label: string }>; member?: RosterMember; defaultCohort?: string }) {
  const { options: sportOptions } = useSports();
  const { t } = useTranslation();
  const field = (name: keyof RosterMember & string, errors: Record<string, string>) => ({
    id: `member-${name}`, name, label: t(`institutionModule.form.${name}`), error: errors[name], defaultValue: (member?.[name] as string | null | undefined) ?? "",
  });
  // Imported files may hold a state we don't list; keep it rather than blank it on save.
  const stateOptions = member?.state && !INDIA_STATES_AND_UTS.some((option) => option.value === member.state)
    ? [{ value: member.state, label: member.state }, ...INDIA_STATES_AND_UTS] : INDIA_STATES_AND_UTS;
  return (
    <ActionForm action={saveMemberAction} className="flex flex-col gap-6">
      {(errors) => (
        <>
          <input type="hidden" name="orgSlug" value={orgSlug} />
          {member && <input type="hidden" name="id" value={member.id} />}
          <Panel title={t("institutionModule.form.person")}>
            <div className="grid gap-5 sm:grid-cols-2">
              <Input {...field("full_name", errors)} maxLength={120} autoComplete="off" />
              <Input {...field("date_of_birth", errors)} type="date" />
              <Select id="member-cohort" name="cohortId" label={t("institutionModule.form.cohort")} error={errors.cohortId} options={cohorts} defaultValue={member?.cohort_id ?? defaultCohort ?? (cohorts.length === 1 ? cohorts[0].value : "")} />
              <Input {...field("roll_number", errors)} maxLength={40} optional />
              <Select {...field("gender", errors)} optional placeholder={t("institutionModule.form.none")} options={GENDERS.map((value) => ({ value, label: t(`institutionModule.form.genders.${value}`) }))} />
              <Input {...field("sport", errors)} list="member-sports" maxLength={80} optional autoComplete="off" />
              <datalist id="member-sports">{sportOptions.map((option) => <option key={option.value} value={option.value} />)}</datalist>
            </div>
          </Panel>
          <Panel title={t("institutionModule.form.contact")}>
            <div className="grid gap-5 sm:grid-cols-2">
              <Input {...field("phone", errors)} type="tel" optional autoComplete="off" />
              <Input {...field("email", errors)} type="email" maxLength={200} optional autoComplete="off" />
              <Input {...field("city", errors)} maxLength={80} optional autoComplete="off" />
              <Select {...field("state", errors)} optional placeholder={t("institutionModule.form.none")} options={stateOptions} />
            </div>
          </Panel>
          <Panel title={t("institutionModule.form.guardian")} description={t("institutionModule.form.guardianHelp")}>
            <div className="grid gap-5 sm:grid-cols-2">
              <Input {...field("guardian_name", errors)} maxLength={120} autoComplete="off" />
              <Input {...field("guardian_phone", errors)} type="tel" autoComplete="off" />
              <Select {...field("guardian_relationship", errors)} optional placeholder={t("institutionModule.form.none")} options={RELATIONSHIPS.map((value) => ({ value, label: t(`guardianModule.relationships.${value}`) }))} />
            </div>
          </Panel>
          {!member && (
            <Panel title={t("institutionModule.form.assisted")} description={t("institutionModule.import.guardianNote")}>
              <div className="flex max-w-xl flex-col gap-5">
                <Textarea id="member-reason" name="assisted_reason" rows={2} maxLength={500} label={t("institutionModule.form.reason")} placeholder={t("institutionModule.form.reasonHint")} error={errors.assisted_reason} />
                <Select id="member-agreement" name="agreement_method" defaultValue="" label={t("institutionModule.form.agreement")} error={errors.agreement_method}
                  options={["in_person", "written", "phone"].map((value) => ({ value, label: t(`institutionModule.form.agreements.${value}`) }))} />
              </div>
            </Panel>
          )}
          <SubmitButton className="self-start">{t(member ? "institutionModule.form.update" : "institutionModule.form.save")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
