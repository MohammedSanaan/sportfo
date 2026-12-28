import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Users } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { TeamDialog } from "@/features/organisations/components/TeamForms";
import { requireOrg } from "@/features/organisations/get-org";
import { MANAGER_ROLES } from "@/features/organisations/roles";
import { getServerTranslations } from "@/i18n/server";

export const metadata: Metadata = { title: "Teams | SportFo" };

export default async function TeamsPage({ params }: PageProps<"/workspace/organisations/[orgSlug]/teams">) {
  const { orgSlug } = await params;
  const { org, role, supabase } = await requireOrg(orgSlug);
  const { t: translate } = await getServerTranslations();
  const t = (key: string, vars?: Record<string, string | number>) => translate(`organisationsModule.${key}`, vars);
  const [teams, counts] = await Promise.all([
    supabase.from("organisation_teams").select("id, name, sport, age_group, is_public, status").eq("org_id", org.id).order("status").order("name"),
    supabase.rpc("get_organisation_team_counts", { p_org: org.id }),
  ]);
  if (teams.error) throw new Error(`Loading teams failed: ${teams.error.message}`);
  if (counts.error) console.error("get_organisation_team_counts failed:", counts.error);
  const countByTeam = new Map((counts.data ?? []).map((count) => [count.team_id, count]));
  const create = MANAGER_ROLES.includes(role) && org.status === "active" ? <TeamDialog orgId={org.id} orgSlug={org.slug} /> : null;

  if (teams.data.length === 0) {
    return <><h1 className="sr-only">{t("tabs.teams")}</h1><EmptyState icon={Users} title={t("teams.emptyTitle")} description={t(create ? "teams.emptyManager" : "teams.emptyMember")} action={create} /></>;
  }
  return (
    <>
    <h1 className="sr-only">{t("tabs.teams")}</h1>
    <Panel title={t("teams.title")} description={t("teams.description")} action={create}>
      <ul className="-mx-2 divide-y divide-border-default">
        {teams.data.map((team) => {
          const count = countByTeam.get(team.id);
          return (
            <li key={team.id}>
              <Link href={`/workspace/organisations/${org.slug}/teams/${team.id}`} className="flex items-center gap-4 rounded-xl px-2 py-4 transition-colors hover:bg-surface-muted">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold break-words text-ink-900">{team.name}</span>
                  <span className="mt-0.5 block text-sm text-ink-500">{[team.sport, team.age_group, count && t(count.athletes === 1 ? "teams.athlete" : "teams.athletes", { count: count.athletes })].filter(Boolean).join(" · ")}</span>
                </span>
                {team.status === "archived" && <StatusPill status="archived" label={translate("workspace.status.archived")} />}
                <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-ink-500" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Panel>
    </>
  );
}
