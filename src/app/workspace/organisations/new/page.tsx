import type { Metadata } from "next";
import { Building2 } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { PageHeader } from "@/components/workspace/PageHeader";
import { RegisterWizard } from "@/features/organisations/components/RegisterWizard";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";

export const metadata: Metadata = { title: "Register an organisation | SportFo" };

export default async function NewOrganisationPage() {
  const { user, access, supabase } = await requireUser("/workspace/organisations/new");
  const { t: translate } = await getServerTranslations();
  const t = (key: string) => translate(`organisationsModule.${key}`);
  const header = <PageHeader title={t("register.title")} description={t("register.description")} back={{ href: "/workspace/organisations", label: t("list.title") }} />;
  if (access.is_minor) {
    return <>{header}<EmptyState icon={Building2} title={t("register.minorTitle")} description={t("register.minorDescription")} /></>;
  }
  const { data: documents, error } = await supabase.from("member_documents").select("title, path").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
  if (error) console.error("Loading documents failed:", error);
  return (
    <>
      {header}
      <div className="max-w-2xl"><RegisterWizard userId={user.id} documents={documents ?? []} /></div>
    </>
  );
}
