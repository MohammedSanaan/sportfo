"use client";

import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { useTranslation } from "@/i18n/LocaleProvider";
import { conversationLockAction, memberSuspensionAction, organisationStatusAction, resolveReportAction, triageReportAction } from "../actions";
import { ReasonDialog } from "./ReasonDialog";

export function TriageButton({ id, action }: { id: string; action: "investigate" | "reopen" }) {
  const { t } = useTranslation();
  return (
    <ActionForm action={triageReportAction}>
      <input type="hidden" name="id" value={id} />
      <SubmitButton variant="secondary" name="action" value={action}>{t(`adminModule.reports.${action}`)}</SubmitButton>
    </ActionForm>
  );
}

function CheckRow({ name, label, hint }: { name: string; label: string; hint?: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-border-default px-4 py-3 has-checked:border-brand-600 has-checked:bg-brand-50">
      <input type="checkbox" name={name} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
      <span className="text-sm">
        <span className="font-medium text-ink-900">{label}</span>
        {hint && <span className="mt-0.5 block text-ink-500">{hint}</span>}
      </span>
    </label>
  );
}

export function ResolveReportForm({ id, canTakeDown, organisation }: { id: string; canTakeDown: boolean; organisation: string | null }) {
  const { t } = useTranslation();
  const text = (key: string, vars?: Record<string, string>) => t(`adminModule.reports.resolve.${key}`, vars);
  return (
    <ActionForm action={resolveReportAction} className="flex flex-col gap-4">
      {(errors) => (
        <>
          <input type="hidden" name="id" value={id} />
          <Textarea id="resolution" name="resolution" maxLength={2000} label={text("resolution")} helperText={text("resolutionHint")} error={errors.resolution} />
          {canTakeDown && <CheckRow name="takeDown" label={text("takeDown")} />}
          {organisation && <CheckRow name="suspendOrganisation" label={text("suspendOrg", { name: organisation })} hint={text("suspendOrgHint")} />}
          <div className="flex flex-wrap gap-2.5">
            <SubmitButton name="outcome" value="actioned">{text("action")}</SubmitButton>
            <SubmitButton variant="secondary" name="outcome" value="dismissed">{text("dismiss")}</SubmitButton>
          </div>
        </>
      )}
    </ActionForm>
  );
}

export function OrganisationStatusDialog({ id, status }: { id: string; status: string }) {
  const { t } = useTranslation();
  const suspended = status === "suspended";
  const label = t(`adminModule.reports.organisation.${suspended ? "reinstate" : "suspend"}`);
  return (
    <ReasonDialog
      id="org-status" action={organisationStatusAction} hidden={{ id, status: suspended ? "active" : "suspended" }}
      trigger={label} triggerVariant={suspended ? "secondary" : "danger"} title={label} description={t("adminModule.reports.organisation.description")} submit={label} submitVariant={suspended ? "primary" : "danger"}
    />
  );
}

export function MemberSuspensionDialog({ id, suspended }: { id: string; suspended: boolean }) {
  const { t } = useTranslation();
  const text = (key: string, vars?: Record<string, number>) => t(`adminModule.reports.suspend.${key}`, vars);
  return suspended ? (
    <ReasonDialog id="lift" action={memberSuspensionAction} hidden={{ id, days: "0" }} trigger={text("lift")} title={text("liftTitle")} description={text("liftDescription")} submit={text("lift")} />
  ) : (
    <ReasonDialog id="suspend" action={memberSuspensionAction} hidden={{ id }} trigger={text("trigger")} triggerVariant="danger" title={text("title")} description={text("description")} submit={text("submit")} submitVariant="danger">
      {() => (
        <Select id="suspend-days" name="days" defaultValue="7" label={text("length")} options={[...[7, 30, 90].map((count) => ({ value: String(count), label: text("days", { count }) })), { value: "36500", label: text("indefinite") }]} />
      )}
    </ReasonDialog>
  );
}

export function ConversationLockDialog({ id, locked }: { id: string; locked: boolean }) {
  const { t } = useTranslation();
  const label = t(`adminModule.reports.messages.${locked ? "unlock" : "lock"}`);
  return (
    <ReasonDialog
      id="conversation-lock" action={conversationLockAction} hidden={{ id, locked: String(!locked) }} trigger={label} triggerVariant={locked ? "secondary" : "danger"}
      title={label} description={t("adminModule.reports.messages.lockHint")} submit={label} submitVariant={locked ? "primary" : "danger"}
    />
  );
}
