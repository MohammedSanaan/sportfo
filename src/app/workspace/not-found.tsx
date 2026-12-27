import Link from "next/link";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { buttonClass } from "@/components/workspace/button-class";
import { getServerTranslations } from "@/i18n/server";

export default async function WorkspaceNotFound() {
  const { t } = await getServerTranslations();
  return (
    <EmptyState
      icon={SearchX}
      title={t("workspace.notFound.title")}
      description={t("workspace.notFound.description")}
      action={<Link href="/workspace" className={buttonClass()}>{t("workspace.notFound.home")}</Link>}
    />
  );
}
