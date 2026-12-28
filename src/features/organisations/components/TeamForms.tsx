"use client";

import { Plus, UserPlus } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Dialog } from "@/components/workspace/Dialog";
import { withSavedSport } from "@/lib/sports/catalog";
import { useSports } from "@/lib/sports/SportsProvider";
import { archiveTeamAction, inviteAthleteAction, saveTeamAction, setCoachAction, setTeamAthleteAction } from "../actions";
import { useModuleText } from "./use-module-text";

export interface TeamValues { id: string; name: string; sport: string; age_group: string | null; description: string | null; is_public: boolean }

export function TeamDialog({ orgId, orgSlug, team }: { orgId: string; orgSlug: string; team?: TeamValues }) {
  const { options: sportOptions } = useSports();
  const t = useModuleText();
  // A sport saved before the catalogue changed stays selectable.
  const sports = withSavedSport(sportOptions, team?.sport);
  return (
    <Dialog
      triggerVariant={team ? "secondary" : "primary"}
      trigger={team ? t("teams.edit") : <><Plus aria-hidden className="h-4 w-4" />{t("teams.create")}</>}
      title={t(team ? "teams.edit" : "teams.create")}
    >
      {(close) => (
        <ActionForm action={saveTeamAction} onSuccess={close} className="flex flex-col gap-4">
          {(errors) => (
            <>
              <input type="hidden" name="orgId" value={orgId} />
              <input type="hidden" name="orgSlug" value={orgSlug} />
              {team && <input type="hidden" name="teamId" value={team.id} />}
              <Input id="team-name" name="name" label={t("fields.teamName")} maxLength={120} defaultValue={team?.name} error={errors.name} />
              <Select id="team-sport" name="sport" label={t("fields.sport")} placeholder={t("fields.chooseSport")} defaultValue={team?.sport ?? ""} options={sports} error={errors.sport} />
              <Input id="team-age" name="ageGroup" label={t("fields.ageGroup")} helperText={t("fields.ageGroupHint")} optional maxLength={60} defaultValue={team?.age_group ?? ""} />
              <Textarea id="team-description" name="description" label={t("fields.teamDescription")} optional rows={3} maxLength={1000} defaultValue={team?.description ?? ""} />
              <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
                <input type="checkbox" name="isPublic" defaultChecked={team?.is_public} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
                <span><span className="font-medium text-ink-800">{t("teams.publicLabel")}</span><span className="mt-0.5 block leading-relaxed text-ink-500">{t("teams.publicHint")}</span></span>
              </label>
              <SubmitButton>{t(team ? "settings.save" : "teams.create")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}

export function ArchiveTeam({ teamId, archived }: { teamId: string; archived: boolean }) {
  const t = useModuleText();
  return (
    <ActionForm action={archiveTeamAction} confirm={archived ? undefined : t("teams.archiveConfirm")}>
      <input type="hidden" name="teamId" value={teamId} />
      <SubmitButton name="archived" value={String(!archived)} variant="quiet">{t(archived ? "teams.restore" : "teams.archive")}</SubmitButton>
    </ActionForm>
  );
}

export function AssignCoach({ teamId, options }: { teamId: string; options: Array<{ value: string; label: string }> }) {
  const t = useModuleText();
  return (
    <ActionForm action={setCoachAction} resetOnSuccess className="flex flex-col gap-3 sm:flex-row sm:items-end">
      {(errors) => (
        <>
          <input type="hidden" name="teamId" value={teamId} />
          <div className="sm:w-72"><Select id="team-coach" name="userId" label={t("teams.addCoach")} placeholder={t("teams.chooseCoach")} defaultValue="" options={options} error={errors.userId} /></div>
          <SubmitButton name="assigned" value="true" variant="secondary" className="h-12">{t("teams.assign")}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

export function RemoveCoach({ teamId, userId, name }: { teamId: string; userId: string; name: string }) {
  const t = useModuleText();
  return (
    <ActionForm action={setCoachAction} confirm={t("teams.removeCoachConfirm", { name })}>
      <input type="hidden" name="teamId" value={teamId} />
      <input type="hidden" name="userId" value={userId} />
      <SubmitButton name="assigned" value="false" variant="quiet">{t("teams.removeCoach")}<span className="sr-only">: {name}</span></SubmitButton>
    </ActionForm>
  );
}

export function InviteAthlete({ teamId }: { teamId: string }) {
  const t = useModuleText();
  return (
    <Dialog triggerVariant="primary" trigger={<><UserPlus aria-hidden className="h-4 w-4" />{t("teams.addAthlete")}</>} title={t("teams.addAthlete")} description={t("teams.addAthleteDescription")}>
      {(close) => (
        <ActionForm action={inviteAthleteAction} onSuccess={close} resetOnSuccess className="flex flex-col gap-4">
          {(errors) => (
            <>
              <input type="hidden" name="teamId" value={teamId} />
              <Input id="athlete-sportfo-id" name="sportfoId" label={t("fields.sportfoId")} helperText={t("fields.sportfoIdHint")} autoCapitalize="characters" autoComplete="off" error={errors.sportfoId} />
              <Input id="athlete-position" name="position" label={t("fields.position")} optional maxLength={80} />
              <SubmitButton>{t("members.sendInvite")}</SubmitButton>
            </>
          )}
        </ActionForm>
      )}
    </Dialog>
  );
}

interface ManageAthleteProps { teamId: string; userId: string; name: string; status: string; position: string | null }

export function ManageAthlete({ teamId, userId, name, status, position }: ManageAthleteProps) {
  const t = useModuleText();
  const identity = (
    <>
      <input type="hidden" name="teamId" value={teamId} />
      <input type="hidden" name="userId" value={userId} />
    </>
  );
  if (status === "invited") {
    return (
      <ActionForm action={setTeamAthleteAction} confirm={t("teams.cancelConfirm")}>
        {identity}
        <SubmitButton name="status" value="left" variant="quiet">{t("members.cancelInvite")}</SubmitButton>
      </ActionForm>
    );
  }
  return (
    <Dialog trigger={<>{t("members.manage")}<span className="sr-only">: {name}</span></>} title={name}>
      {(close) => (
        <div className="flex flex-col gap-6">
          <ActionForm action={setTeamAthleteAction} onSuccess={close} className="flex flex-col gap-4">
            {identity}
            <Select id={`status-${userId}`} name="status" label={t("fields.status")} defaultValue={status} options={["active", "inactive"].map((value) => ({ value, label: t(`teams.status.${value}`) }))} />
            <Input id={`position-${userId}`} name="position" label={t("fields.position")} optional maxLength={80} defaultValue={position ?? ""} />
            <SubmitButton>{t("settings.save")}</SubmitButton>
          </ActionForm>
          <ActionForm action={setTeamAthleteAction} onSuccess={close} confirm={t("teams.removeConfirm", { name })} className="border-t border-border-default pt-5">
            {identity}
            <SubmitButton name="status" value="left" variant="danger" className="w-full">{t("teams.remove")}</SubmitButton>
          </ActionForm>
        </div>
      )}
    </Dialog>
  );
}
