import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, School } from "lucide-react";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { Panel } from "@/components/workspace/Panel";
import { onboardingOrganisations } from "@/features/institution/context";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";

export const metadata: Metadata = { title: "Onboarding | SportFo" };

export default async function InstitutionPickerPage() {
  const { access } = await requireUser("/workspace/institution");
  const { t } = await getServerTranslations();
  const organisations = onboardingOrganisations(access);
  if (organisations.length === 1) redirect(`/workspace/institution/${organisations[0].slug}`);
  return (
    <>
      <PageHeader title={t("institutionModule.title")} description={organisations.length > 0 ? t("institutionModule.pickDescription") : undefined} />
      {organisations.length === 0 ? (
        <EmptyState icon={School} title={t("institutionModule.noneTitle")} description={t("institutionModule.noneDescription")}
          action={<Link href="/workspace/organisations" className={buttonClass()}>{t("institutionModule.noneAction")}</Link>} />
      ) : (
        <Panel>
          <ul className="divide-y divide-border-default">
            {organisations.map((org) => (
              <li key={org.id}>
                <Link href={`/workspace/institution/${org.slug}`} className="flex min-h-14 items-center justify-between gap-4 text-sm font-semibold text-ink-900 hover:text-brand-700">
                  {org.name}<ChevronRight aria-hidden className="h-4 w-4 text-ink-400" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
