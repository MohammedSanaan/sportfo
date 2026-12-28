import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { EmptyState } from "@/components/workspace/EmptyState";
import { buttonClass } from "@/components/workspace/button-class";
import { getServerTranslations } from "@/i18n/server";

export async function NoAccess() {
  const { t } = await getServerTranslations();
  return (
    <>
      <h1 className="sr-only">{t("adminModule.noAccess.title")}</h1>
      <EmptyState
        icon={LockKeyhole}
        title={t("adminModule.noAccess.title")}
        description={t("adminModule.noAccess.description")}
        action={<Link href="/workspace" className={buttonClass()}>{t("adminModule.noAccess.action")}</Link>}
      />
    </>
  );
}
