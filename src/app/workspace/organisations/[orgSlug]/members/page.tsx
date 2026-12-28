import type { Metadata } from "next";
import { AthleteAvatar } from "@/components/ui/AthleteAvatar";
import { Panel } from "@/components/workspace/Panel";
import { StatusPill } from "@/components/workspace/StatusPill";
import { InviteMember, ManageMember } from "@/features/organisations/components/MemberForms";
import { requireOrg } from "@/features/organisations/get-org";
import { assignableRoles, canManageMember, ORG_ROLES, type OrgRole } from "@/features/organisations/roles";
import { getServerTranslations } from "@/i18n/server";
import { getMemberCards } from "@/lib/access/member-cards";

export const metadata: Metadata = { title: "Members | SportFo" };

export default async function MembersPage({ params }: PageProps<"/workspace/organisations/[orgSlug]/members">) {
  const { orgSlug } = await params;
  const { org, role, user, supabase } = await requireOrg(orgSlug);
  const { t: translate } = await getServerTranslations();
  const t = (key: string, vars?: Record<string, string | number>) => translate(`organisationsModule.${key}`, vars);
  const { data, error } = await supabase
    .from("organisation_members").select("user_id, role, status, title").eq("org_id", org.id).in("status", ["active", "invited"]).order("created_at");
  if (error) throw new Error(`Loading members failed: ${error.message}`);
  const members = data.toSorted((a, b) => Number(b.status === "active") - Number(a.status === "active") || ORG_ROLES.indexOf(a.role as OrgRole) - ORG_ROLES.indexOf(b.role as OrgRole));
  // get_member_cards answers at most 200 people per call.
  const cards = new Map((await Promise.all(
    Array.from({ length: Math.ceil(members.length / 200) }, (_, index) => getMemberCards(supabase, members.slice(index * 200, (index + 1) * 200).map((member) => member.user_id))),
  )).flatMap((batch) => [...batch]));
  const roles = assignableRoles(role);

  return (
    <>
    <h1 className="sr-only">{t("tabs.members")}</h1>
    <Panel title={t("members.title")} description={t("members.description")} action={roles.length > 0 && org.status === "active" && <InviteMember orgId={org.id} roles={roles} />}>
      <ul className="divide-y divide-border-default">
        {members.map((member) => {
          const card = cards.get(member.user_id);
          const name = card?.displayName ?? t("someone");
          const memberRole = member.role as OrgRole;
          return (
            <li key={member.user_id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0">
              <AthleteAvatar fullName={name} size="sm" photoUrl={card?.photoUrl} />
              <div className="min-w-0 flex-1 basis-40">
                <p className="font-semibold break-words text-ink-900">{name}{member.user_id === user.id && <span className="font-normal text-ink-500"> {t("members.you")}</span>}</p>
                <p className="mt-0.5 text-sm break-words text-ink-500">{[t(`roles.${memberRole}.label`), member.title, card?.sportfoId].filter(Boolean).join(" · ")}</p>
              </div>
              {member.status === "invited" && <StatusPill status="invited" label={translate("workspace.status.invited")} />}
              {member.user_id !== user.id && canManageMember(role, memberRole) && org.status === "active" && (
                <ManageMember orgId={org.id} userId={member.user_id} name={name} role={memberRole} title={member.title} roles={roles} invited={member.status === "invited"} />
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
    </>
  );
}
