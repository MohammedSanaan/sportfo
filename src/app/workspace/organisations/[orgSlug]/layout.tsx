import Link from "next/link";
import { StatusPill } from "@/components/workspace/StatusPill";
import { OrgLogo } from "@/features/organisations/components/OrgLogo";
import { OrgTabs } from "@/features/organisations/components/OrgTabs";
import { requireOrg } from "@/features/organisations/get-org";
import { tabPath, tabsForRole } from "@/features/organisations/roles";
import { effectiveVerification } from "@/features/organisations/verification";
import { getServerTranslations } from "@/i18n/server";
import { todayInIndia } from "@/lib/format-date";

export default async function OrganisationLayout({ children, params }: LayoutProps<"/workspace/organisations/[orgSlug]">) {
  const { orgSlug } = await params;
  const { org, role } = await requireOrg(orgSlug);
  const { t } = await getServerTranslations();
  const verification = effectiveVerification(org, todayInIndia());

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-4">
          <OrgLogo path={org.logo_path} size="md" />
          <div className="min-w-0 flex-1">
            <p className="text-xl font-bold tracking-tight break-words text-ink-900 sm:text-2xl">{org.name}</p>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-ink-500">
              <StatusPill status={verification} label={t(`workspace.status.${verification}`)} />
              <span>{t("organisationsModule.layout.yourRole", { role: t(`organisationsModule.roles.${role}.label`) })}</span>
              {org.is_public && org.status === "active" && (
                <Link href={`/organisations/${org.slug}`} className="font-medium text-brand-700 hover:underline">
                  {t("organisationsModule.layout.publicPage")}
                </Link>
              )}
            </p>
          </div>
        </div>
        {org.status === "suspended" && (
          <p role="status" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{t("organisationsModule.layout.suspended")}</p>
        )}
        <OrgTabs
          label={t("organisationsModule.layout.tabsLabel")}
          tabs={tabsForRole(role).map((tab) => ({ href: tabPath(org.slug, tab), label: t(`organisationsModule.tabs.${tab}`) }))}
        />
      </div>
      {children}
    </div>
  );
}
