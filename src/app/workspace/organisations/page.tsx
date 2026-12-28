import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Plus } from "lucide-react";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { InvitationResponse, LeaveTeam } from "@/features/organisations/components/MemberForms";
import { OrgLogo } from "@/features/organisations/components/OrgLogo";
import { effectiveVerification } from "@/features/organisations/verification";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";
import { getMemberCards } from "@/lib/access/member-cards";
import { todayInIndia } from "@/lib/format-date";

export const metadata: Metadata = { title: "Organisations | SportFo" };

export default async function OrganisationsPage() {
  const { user, access, supabase } = await requireUser("/workspace/organisations");
  const { t: translate } = await getServerTranslations();
  const t = (key: string, vars?: Record<string, string | number>) => translate(`organisationsModule.${key}`, vars);

  const [memberships, invitations, teams] = await Promise.all([
    supabase
      .from("organisation_members")
      .select("role, organisations!inner(id, slug, name, kind, city, state, logo_path, status, verification_status, verified_until)")
      .eq("user_id", user.id).eq("status", "active").neq("organisations.status", "archived"),
    supabase.rpc("get_my_organisation_invitations"),
    supabase.rpc("get_my_teams"),
  ]);
  for (const { error } of [memberships, invitations, teams]) if (error) throw new Error(`Loading organisations failed: ${error.message}`);

  const orgs = (memberships.data ?? []).sort((a, b) => a.organisations.name.localeCompare(b.organisations.name));
  const staffInvitations = invitations.data ?? [];
  const teamInvitations = (teams.data ?? []).filter((team) => team.status === "invited");
  const myTeams = (teams.data ?? []).filter((team) => team.status !== "invited");
  const cards = await getMemberCards(supabase, staffInvitations.map((invitation) => invitation.invited_by));
  const register = access.is_minor ? null : (
    <Link href="/workspace/organisations/new" className={buttonClass()}><Plus aria-hidden className="h-4 w-4" />{t("list.register")}</Link>
  );
  const nothing = orgs.length + staffInvitations.length + (teams.data ?? []).length === 0;

  return (
    <>
      <PageHeader title={t("list.title")} description={t("list.description")} actions={nothing ? undefined : register} />

      {(staffInvitations.length > 0 || teamInvitations.length > 0) && (
        <Panel title={t("invitations.title")}>
          <ul className="divide-y divide-border-default">
            {staffInvitations.map((invitation) => (
              <li key={invitation.org_id} className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 text-sm text-ink-500">
                  <p className="text-base font-semibold break-words text-ink-900">{invitation.name}</p>
                  <p className="mt-1">{t("invitations.asRole", { role: t(`roles.${invitation.role}.label`), name: cards.get(invitation.invited_by)?.displayName ?? t("someone") })}</p>
                  <p className="mt-1">{t(invitation.is_verified ? "invitations.verified" : "invitations.unverified")}</p>
                </div>
                <InvitationResponse orgId={invitation.org_id} />
              </li>
            ))}
            {teamInvitations.map((team) => (
              <li key={team.team_id} className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 text-sm text-ink-500">
                  <p className="text-base font-semibold break-words text-ink-900">{team.team_name}, {team.org_name}</p>
                  <p className="mt-1">{t("invitations.toTeam", { sport: team.sport })}</p>
                  <p className="mt-1 max-w-xl leading-relaxed">{t(team.needs_consent ? "invitations.needsConsent" : "invitations.sharing")}</p>
                </div>
                <InvitationResponse teamId={team.team_id} canAccept={!team.needs_consent} />
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {orgs.length > 0 && (
        <Panel title={t("list.yours")}>
          <ul className="-mx-2 divide-y divide-border-default">
            {orgs.map(({ role, organisations: org }) => {
              const status = org.status === "suspended" ? "suspended" : effectiveVerification(org, todayInIndia());
              return (
                <li key={org.id}>
                  <Link href={`/workspace/organisations/${org.slug}`} className="flex items-center gap-4 rounded-xl px-2 py-4 transition-colors hover:bg-surface-muted">
                    <OrgLogo path={org.logo_path} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold break-words text-ink-900">{org.name}</span>
                      <span className="mt-0.5 block text-sm text-ink-500">{[t(`kinds.${org.kind}`), org.city, t(`roles.${role}.label`)].filter(Boolean).join(" · ")}</span>
                    </span>
                    <StatusPill status={status} label={translate(`workspace.status.${status}`)} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

      {myTeams.length > 0 && (
        <Panel title={t("list.teams")} description={t("list.teamsDescription")}>
          <ul className="divide-y divide-border-default">
            {myTeams.map((team) => (
              <li key={team.team_id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0">
                <div className="min-w-0 text-sm text-ink-500">
                  <p className="font-semibold break-words text-ink-900">{team.team_name}</p>
                  <p className="mt-0.5">
                    {team.org_is_public ? <Link href={`/organisations/${team.org_slug}`} className="font-medium text-brand-700 hover:underline">{team.org_name}</Link> : team.org_name}
                    {" · "}{[team.sport, team.age_group].filter(Boolean).join(" · ")}
                  </p>
                  {team.needs_consent && <p className="mt-1">{t("list.consentPaused")}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill status={team.status === "active" ? "active" : "paused"} label={t(`teams.status.${team.status}`)} />
                  <LeaveTeam teamId={team.team_id} userId={user.id} name={team.team_name} />
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {nothing && <EmptyState icon={Building2} title={t("list.emptyTitle")} description={t(access.is_minor ? "list.emptyMinor" : "list.emptyDescription")} action={register} />}
    </>
  );
}
