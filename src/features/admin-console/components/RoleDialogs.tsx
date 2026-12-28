"use client";

import { X } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useTranslation } from "@/i18n/LocaleProvider";
import { setRoleAction } from "../actions";
import { ReasonDialog } from "./ReasonDialog";

export const ROLE_NAMES = ["admin", "moderator", "reviewer", "support", "assessor", "scout"];

export function GrantRoleDialog({ userId, name, today }: { userId: string; name: string; today: string }) {
  const { t } = useTranslation();
  const text = (key: string, vars?: Record<string, string>) => t(`adminModule.roles.${key}`, vars);
  return (
    <ReasonDialog id={`grant-${userId}`} action={setRoleAction} hidden={{ id: userId, grant: "true" }} trigger={text("grant")} title={text("grantTitle", { name })} submit={text("grant")}>
      {(errors) => (
        <>
          <Select
            id={`role-${userId}`} name="role" defaultValue="" label={text("role")} placeholder={text("choose")} error={errors.role}
            options={ROLE_NAMES.map((role) => ({ value: role, label: `${text(`names.${role}`)}: ${text(`explain.${role}`)}` }))}
          />
          <Input id={`ends-${userId}`} name="ends" type="date" min={today} optional label={text("ends")} helperText={text("endsHint")} error={errors.ends} />
        </>
      )}
    </ReasonDialog>
  );
}

export function RoleChip({ userId, name, role, detail, removable }: { userId: string; name: string; role: string; detail?: string; removable: boolean }) {
  const { t } = useTranslation();
  const label = t(`adminModule.roles.names.${role}`);
  return (
    <span className="inline-flex min-h-11 items-center rounded-xl bg-surface-muted pl-3.5 text-sm font-medium text-ink-800">
      <span className={removable ? "" : "pr-3.5"}>{label}{detail && <span className="font-normal text-ink-500"> {detail}</span>}</span>
      {removable && (
        <ReasonDialog
          id={`remove-${userId}-${role}`} action={setRoleAction} hidden={{ id: userId, role, grant: "false" }}
          trigger={<><X aria-hidden className="h-4 w-4" /><span className="sr-only">{t("adminModule.roles.removeRole", { role: label })}</span></>}
          triggerVariant="quiet" triggerClassName="w-11 px-0!" title={t("adminModule.roles.removeTitle", { role: label, name })} description={t("adminModule.roles.removeDescription")}
          submit={t("adminModule.roles.remove")} submitVariant="danger"
        />
      )}
    </span>
  );
}
