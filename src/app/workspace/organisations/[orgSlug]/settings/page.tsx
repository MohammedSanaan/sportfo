import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/workspace/button-class";
import { Panel } from "@/components/workspace/Panel";
import { LogoForm, PrivateDetailsForm, ProfileForm, TransferForm } from "@/features/organisations/components/SettingsForms";
import { requireOrg } from "@/features/organisations/get-org";
import { MANAGER_ROLES } from "@/features/organisations/roles";
import { getServerTranslations } from "@/i18n/server";
import { getMemberCards } from "@/lib/access/member-cards";

export const metadata: Metadata = { title: "Organisation settings | SportFo" };

export default async function OrganisationSettingsPage({ params }: PageProps<"/workspace/organisations/[orgSlug]/settings">) {
  const { orgSlug } = await params;
  const { org, role, user, supabase } = await requireOrg(orgSlug, MANAGER_ROLES);
  const { t: translate } = await getServerTranslations();
  const t = (key: string) => translate(`organisationsModule.${key}`);
  const [details, members] = await Promise.all([
    supabase.from("organisation_private").select("*").eq("org_id", org.id).maybeSingle(),
    role === "owner"
      ? supabase.from("organisation_members").select("user_id").eq("org_id", org.id).eq("status", "active").neq("user_id", user.id).limit(200)
      : { data: [], error: null },
  ]);
  if (details.error) throw new Error(`Loading settings failed: ${details.error.message}`);
  const cards = await getMemberCards(supabase, (members.data ?? []).map((member) => member.user_id));
  const isVerified = org.verification_status === "verified";

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <h1 className="sr-only">{t("tabs.settings")}</h1>
      <Panel title={t("settings.verification")} description={t("settings.verificationDescription")} action={<Link href={`/workspace/organisations/${org.slug}/settings/verification`} className={buttonClass("secondary")}>{t("overview.viewVerification")}</Link>}>
        {null}
      </Panel>
      <Panel title={t("settings.profile")} description={t("settings.profileDescription")}>
        <div className="mb-6 border-b border-border-default pb-6"><LogoForm orgId={org.id} userId={user.id} logoPath={org.logo_path} /></div>
        <ProfileForm orgId={org.id} kind={org.kind} isPublic={org.is_public} isVerified={isVerified} values={org} />
      </Panel>
      <Panel title={t("settings.private")} description={t("settings.privateDescription")}>
        <PrivateDetailsForm orgId={org.id} isVerified={isVerified} values={details.data ?? {}} />
      </Panel>
      {role === "owner" && (
        <Panel title={t("settings.ownership")} description={t("settings.ownershipDescription")}>
          {cards.size === 0
            ? <p className="text-sm text-ink-500">{t("settings.noOneToTransfer")}</p>
            : <TransferForm orgId={org.id} orgSlug={org.slug} members={[...cards.values()].map((card) => ({ value: card.userId, label: card.displayName }))} />}
        </Panel>
      )}
    </div>
  );
}
