import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { buttonClass } from "@/components/workspace/button-class";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { InstitutionHeader } from "@/features/institution/components/InstitutionHeader";
import { requireInstitution } from "@/features/institution/context";
import { getServerTranslations } from "@/i18n/server";

export default async function InstitutionLayout({ children, params }: LayoutProps<"/workspace/institution/[orgSlug]">) {
  const { orgSlug } = await params;
  const [{ org, base }, { t }] = await Promise.all([requireInstitution(orgSlug), getServerTranslations()]);
  if (org.verification_status !== "verified") {
    return (
      <>
        <PageHeader title={org.name} />
        <EmptyState icon={ShieldCheck} title={t("institutionModule.unverifiedTitle")} description={t("institutionModule.unverifiedDescription", { name: org.name })}
          action={<Link href={`/workspace/organisations/${org.slug}`} className={buttonClass()}>{t("institutionModule.unverifiedAction")}</Link>} />
      </>
    );
  }
  return (
    <>
      <InstitutionHeader base={base} name={org.name} />
      {children}
    </>
  );
}
