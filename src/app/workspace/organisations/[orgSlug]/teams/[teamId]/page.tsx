import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AthleteAvatar } from "@/components/ui/AthleteAvatar";
import { buttonClass } from "@/components/workspace/button-class";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { ArchiveTeam, AssignCoach, InviteAthlete, ManageAthlete, RemoveCoach, TeamDialog } from "@/features/organisations/components/TeamForms";
import { requireOrg } from "@/features/organisations/get-org";
import { MANAGER_ROLES } from "@/features/organisations/roles";
import { effectiveVerification } from "@/features/organisations/verification";
import { getServerTranslations } from "@/i18n/server";
import { getMemberCards } from "@/lib/access/member-cards";
import { formatDate, todayInIndia } from "@/lib/format-date";
import { buildProfilePhotoUrl } from "@/lib/storage/profile-photo";

export const metadata: Metadata = { title: "Team | SportFo" };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default async function TeamPage({ params }: PageProps<"/workspace/organisations/[orgSlug]/teams/[teamId]">) {
  const { orgSlug, teamId } = await params;
  const { org, role, user, supabase } = await requireOrg(orgSlug);
  if (!UUID.test(teamId)) notFound();
  const { t: translate, locale } = await getServerTranslations();
  const t = (key: string, vars?: Record<string, string | number>) => translate(`organisationsModule.${key}`, vars);

  const [teamResult, coachResult] = await Promise.all([
    supabase.from("organisation_teams").select("*").eq("id", teamId).eq("org_id", org.id).maybeSingle(),
    supabase.from("organisation_team_coaches").select("user_id").eq("team_id", teamId),
  ]);
  if (teamResult.error || coachResult.error) throw new Error(`Loading team failed: ${(teamResult.error ?? coachResult.error)?.message}`);
  const team = teamResult.data;
  if (!team) notFound();

  const editable = org.status === "active";
  const manages = MANAGER_ROLES.includes(role) && editable;
  const coachIds = coachResult.data.map((coach) => coach.user_id);
  const isCoach = role === "coach" && coachIds.includes(user.id);
  const seesRoster = MANAGER_ROLES.includes(role) || role === "staff" || isCoach;
  const runsRoster = (manages || (isCoach && editable)) && team.status === "active";
  const verified = effectiveVerification(org, todayInIndia()) === "verified";

  const [candidates, roster] = await Promise.all([
    manages
      ? supabase.from("organisation_members").select("user_id").eq("org_id", org.id).eq("status", "active").in("role", ["owner", "admin", "coach"])
      : { data: [], error: null },
    seesRoster ? supabase.rpc("get_team_roster", { p_team: team.id }) : { data: [], error: null },
  ]);
  if (roster.error) throw new Error(`Loading roster failed: ${roster.error.message}`);
  const coachOptions = (candidates.data ?? []).map((member) => member.user_id).filter((id) => !coachIds.includes(id));
  const cards = await getMemberCards(supabase, [...coachIds, ...coachOptions]);
  const nameOf = (id: string) => cards.get(id)?.displayName ?? t("someone");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={team.name}
        description={[team.sport, team.age_group, t(team.is_public ? "teams.shownPublicly" : "teams.notShown")].filter(Boolean).join(" · ")}
        back={{ href: `/workspace/organisations/${org.slug}/teams`, label: t("teams.title") }}
        actions={manages && (
          <>
            <ArchiveTeam teamId={team.id} archived={team.status === "archived"} />
            {team.status === "active" && <TeamDialog orgId={org.id} orgSlug={org.slug} team={team} />}
          </>
        )}
      />
      {team.status === "archived" && <p role="status" className="rounded-xl bg-surface-muted px-4 py-3 text-sm text-ink-600">{t("teams.archivedNote")}</p>}
      {team.description && <p className="max-w-2xl text-sm leading-relaxed whitespace-pre-line text-ink-600">{team.description}</p>}

      <Panel title={t("teams.coaches")}>
        {coachIds.length === 0 ? <p className="text-sm text-ink-500">{t("teams.noCoaches")}</p> : (
          <ul className="divide-y divide-border-default">
            {coachIds.map((id) => (
              <li key={id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                <AthleteAvatar fullName={nameOf(id)} size="sm" photoUrl={cards.get(id)?.photoUrl} />
                <p className="min-w-0 flex-1 font-medium break-words text-ink-900">{nameOf(id)}</p>
                {manages && <RemoveCoach teamId={team.id} userId={id} name={nameOf(id)} />}
              </li>
            ))}
          </ul>
        )}
        {manages && team.status === "active" && coachOptions.length > 0 && (
          <div className="mt-5 border-t border-border-default pt-5">
            <AssignCoach teamId={team.id} options={coachOptions.map((id) => ({ value: id, label: nameOf(id) }))} />
          </div>
        )}
      </Panel>

      {!seesRoster ? <p className="text-sm text-ink-500">{t("teams.rosterPrivate")}</p> : (
        <Panel title={t("teams.roster")} description={t("teams.rosterDescription")} action={runsRoster && verified && <InviteAthlete teamId={team.id} />}>
          {runsRoster && !verified && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-muted px-4 py-3">
              <p className="text-sm text-ink-600">{t("teams.verifyFirst")}</p>
              {manages && <Link href={`/workspace/organisations/${org.slug}/settings/verification`} className={buttonClass("secondary")}>{t("teams.verify")}</Link>}
            </div>
          )}
          {(roster.data ?? []).length === 0 ? <p className="text-sm text-ink-500">{t("teams.noAthletes")}</p> : (
            <ul className="divide-y divide-border-default">
              {(roster.data ?? []).map((athlete) => {
                const name = athlete.display_name ?? (athlete.is_junior ? t("teams.junior") : t("teams.invitedAthlete"));
                const detail = athlete.needs_consent
                  ? t("teams.waitingConsent")
                  : [athlete.position_role, athlete.joined_at && t("teams.joined", { date: formatDate(athlete.joined_at, locale) })].filter(Boolean).join(" · ");
                return (
                  <li key={athlete.user_id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0">
                    <AthleteAvatar fullName={name} size="sm" photoUrl={buildProfilePhotoUrl(athlete.photo_path)} />
                    <div className="min-w-0 flex-1 basis-40">
                      <p className="font-semibold break-words text-ink-900">{name}{athlete.sportfo_id && <span className="font-normal text-ink-500"> {athlete.sportfo_id}</span>}</p>
                      {detail && <p className="mt-0.5 text-sm text-ink-500">{detail}</p>}
                    </div>
                    <StatusPill status={athlete.status === "inactive" ? "paused" : athlete.status} label={t(`teams.status.${athlete.status}`)} />
                    {runsRoster && <ManageAthlete teamId={team.id} userId={athlete.user_id} name={name} status={athlete.status} position={athlete.position_role} />}
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      )}
    </div>
  );
}
