import type { Metadata } from "next";
import { PageHeader } from "@/components/workspace/PageHeader";
import { requireUser } from "@/lib/access/get-access";
import { getServerTranslations } from "@/i18n/server";

export const metadata: Metadata = { title: "Home | SportFo" };

export default async function WorkspaceHomePage() {
  await requireUser("/workspace");
  const { t } = await getServerTranslations();
  return <PageHeader title={t("workspace.nav.home")} />;
}
