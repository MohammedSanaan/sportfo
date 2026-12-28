"use client";

import { UserPlus } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import { changeMemberAction, inviteMemberAction, removeMemberAction, respondInvitationAction, respondTeamAction, setTeamAthleteAction } from "../actions";
import type { OrgRole } from "../roles";
import { useModuleText } from "./use-module-text";

function RoleFields({ id, roles, role, title, error }: { id: string; roles: OrgRole[]; role?: OrgRole; title?: string | null; error?: string }) {
  const t = useModuleText();
  return (
    <>
      <Select
        id={`${id}-role`}
        name="role"
        label={t("fields.role")}
        defaultValue={role ?? ""}
        placeholder={t("fields.chooseRole")}
        error={error}
        options={roles.map((value) => ({ value, label: t(`roles.${value}.label`) }))}
      />
      <dl className="flex flex-col gap-1.5 rounded-xl bg-surface-muted px-4 py-3 text-xs leading-relaxed text-ink-500">
        {roles.map((value) => (
          <div key={value}><dt className="inline font-semibold text-ink-700">{t(`roles.${value}.label`)}: </dt><dd className="inline">{t(`roles.${value}.hint`)}</dd></div>
        ))}
      </dl>
      <Input id={`${id}-title`} name="title" label={t("fields.title")} helperText={t("fields.titleHint")} optional maxLength={120} defaultValue={title ?? ""} />
    </>
  );
}

export function InviteMember({ orgId, roles }: { orgId: string; roles: OrgRole[] }) {
  const t = useModuleText();
  return (
    <Dialog triggerVariant="primary" trigger={<><UserPlus aria-hidden className="h-4 w-4" />{t("members.invite")}</>} title={t("members.inviteTitle")} description={t("members.inviteDescription")}>
      {(close) => (
        <ActionForm action={inviteMemberAction} onSuccess={close} resetOnSuccess className="flex flex-col gap-4">
          {(errors) => (
            <>
              <input type="hidden" name="orgId" value={orgId} />
              <Input id="invite-sportfo-id" name="sportfoId" label={t("fields.sportfoId")} helperText={t("fields.sportfoIdHint")} autoCapitalize="characters" autoComplete="off" error={errors.sportfoId} />
              <RoleFields id="invite" roles={roles} error={errors.role} />
              <SubmitButton>{t("members.sendInvite")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}

interface ManageMemberProps { orgId: string; userId: string; name: string; role: OrgRole; title: string | null; roles: OrgRole[]; invited: boolean }

export function ManageMember({ orgId, userId, name, role, title, roles, invited }: ManageMemberProps) {
  const t = useModuleText();
  return (
    <Dialog trigger={<>{t("members.manage")}<span className="sr-only">: {name}</span></>} title={name} description={t("members.manageDescription")}>
      {(close) => (
        <div className="flex flex-col gap-6">
          <ActionForm action={changeMemberAction} onSuccess={close} className="flex flex-col gap-4">
            <input type="hidden" name="orgId" value={orgId} />
            <input type="hidden" name="userId" value={userId} />
            <RoleFields id={`member-${userId}`} roles={roles} role={role} title={title} />
            <SubmitButton>{t("settings.save")}</SubmitButton>
          </ActionForm>
          <ActionForm action={removeMemberAction} onSuccess={close} confirm={t(invited ? "members.cancelConfirm" : "members.removeConfirm", { name })} className="border-t border-border-default pt-5">
            <input type="hidden" name="orgId" value={orgId} />
            <input type="hidden" name="userId" value={userId} />
            <SubmitButton variant="danger" className="w-full">{t(invited ? "members.cancelInvite" : "members.remove")}</SubmitButton>
          </ActionForm>
        </div>
      )}
    </Dialog>
  );
}

export function LeaveOrganisation({ orgId, userId, name }: { orgId: string; userId: string; name: string }) {
  const t = useModuleText();
  return (
    <ActionForm action={removeMemberAction} confirm={t("members.leaveConfirm", { name })}>
      <input type="hidden" name="orgId" value={orgId} />
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="leaving" value="1" />
      <SubmitButton variant="quiet">{t("members.leave")}</SubmitButton>
    </ActionForm>
  );
}

/** Accept or decline: a staff role (orgId) or a place on a team (teamId). */
export function InvitationResponse({ orgId, teamId, canAccept = true }: { orgId?: string; teamId?: string; canAccept?: boolean }) {
  const t = useModuleText();
  return (
    <ActionForm action={teamId ? respondTeamAction : respondInvitationAction}>
      <input type="hidden" name={teamId ? "teamId" : "orgId"} value={teamId ?? orgId} />
      <div className="flex flex-wrap gap-2.5">
        {canAccept && <SubmitButton name="decision" value="accept">{t("invitations.accept")}</SubmitButton>}
        <SubmitButton name="decision" value="decline" variant="secondary">{t("invitations.decline")}</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function LeaveTeam({ teamId, userId, name }: { teamId: string; userId: string; name: string }) {
  const t = useModuleText();
  return (
    <ActionForm action={setTeamAthleteAction} confirm={t("teams.leaveConfirm", { name })}>
      <input type="hidden" name="teamId" value={teamId} />
      <input type="hidden" name="userId" value={userId} />
      <SubmitButton name="status" value="left" variant="quiet">{t("teams.leave")}</SubmitButton>
    </ActionForm>
  );
}
