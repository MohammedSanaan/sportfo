import type { Metadata } from "next";
import Link from "next/link";
import { BriefcaseMedical } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { buttonClass } from "@/components/workspace/button-class";
import { ServiceForm } from "@/features/services/components/ServiceForm";
import { PROVIDER_TYPES } from "@/features/services/options";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";

export const metadata: Metadata = { title: "Add a service | SportFo" };

export default async function NewServicePage() {
  const { access } = await requireUser("/workspace/services/new");
  const { t } = await getServerTranslations();
  const isProvider = !access.is_minor && access.registrations.some((type) => PROVIDER_TYPES.includes(type));
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t("servicesModule.listings.new")} back={{ href: "/workspace/services", label: t("servicesModule.workspace.title") }} />
      {isProvider ? <ServiceForm /> : (
        <EmptyState icon={BriefcaseMedical} title={t("servicesModule.form.notProvider")} description={t("servicesModule.form.notProviderHelp")}
          action={!access.is_minor && <Link href="/register" className={buttonClass("primary")}>{t("servicesModule.form.register")}</Link>} />
      )}
    </div>
  );
}
